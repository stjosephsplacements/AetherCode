"""Load test of an exam through the gateway, as v1's `pnpm loadtest` (M8).

N students each sign in, open the exam, start it, load the paper, autosave,
run their code on the samples, submit the question and end the test, the way
the exam screen does. Run on the server, never during a real exam:

    python3 loadtest.py --students 1000 --ramp 60 --runs 3

It sets up its own batch of students, a question and a one-question exam in
the first college, signed in as the administrator in ~/aethercode-admin.txt
(like smoke.py, it leaves that data behind, named LOADTEST-<run>). Every
student sends its own lab address in X-Forwarded-For, which the gateway
trusts from this host, so per-address sign-in limits behave as in a lab. With --web, each student's requests after sign-in go
through the web app's /api proxy, so the test covers the whole path a browser uses.

Large runs are split over several generator processes (--processes) and reported as one. --accounts keeps the
imported students for the next run on the same stack, and --max-failures stops a run that is plainly failing.

Prints per-step latency (p50/p95/p99), errors, and how long Judge took to
return run and submission verdicts. Exits non-zero if any student failed.
"""
import argparse, collections, json, os, random, re, statistics, subprocess, sys, tempfile, threading, time, urllib.error, urllib.request, uuid
from concurrent.futures import ThreadPoolExecutor

parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
parser.add_argument("--students", type=int, default=200)
parser.add_argument("--ramp", type=float, default=30, help="seconds over which students arrive")
parser.add_argument("--runs", type=int, default=3, help="sample runs per student")
parser.add_argument("--gateway", default="http://127.0.0.1:8380")
parser.add_argument("--credentials", default=os.path.expanduser("~/aethercode-admin.txt"))
parser.add_argument("--web", default="", help="comma separated web app URLs; students' requests go through them, as from the exam screen")
parser.add_argument("--origin", default="", help="the web app's PUBLIC_ORIGIN, sent as Origin with --web")
parser.add_argument("--processes", type=int, default=0, help="load generators to split the students over; default one per 2000")
parser.add_argument("--accounts", default="", help="keep the imported students here and reuse them next time on the same stack")
parser.add_argument("--max-failures", type=int, default=0, help="give up once this many students have failed (0: never)")
parser.add_argument("--offset", type=int, default=0, help=argparse.SUPPRESS)  # first student number of one generator
parser.add_argument("--json", default="", help=argparse.SUPPRESS)  # where one generator leaves its timings
parser.add_argument("--sitting", default="", help=argparse.SUPPRESS)  # the exam one generator joins
args = parser.parse_args()
if args.web and not args.origin:
    parser.error("--web needs --origin: the web app refuses requests without its own origin")
WEB = [url.rstrip("/") + "/api" for url in args.web.split(",") if url]
BASE = args.gateway + "/api"
RUN = uuid.uuid4().hex[:6].upper()

SOLUTION = "n = int(input())\nprint(n * (n + 1) // 2)\n"
TESTS = [
    {"input": "5\n", "expected_output": "15\n", "sample": True},
    {"input": "10\n", "expected_output": "55\n", "sample": True},
    {"input": "1000000\n", "expected_output": "500000500000\n", "sample": False},
    {"input": "1\n", "expected_output": "1\n", "sample": False},
]

timings, errors, lock = {}, [], threading.Lock()


def call(method, path, body=None, token=None, address=None, expect=None, step=None):
    """One request; records its latency under step and retries 429/503."""
    for attempt in range(6):
        # A student's own requests (they carry a lab address) go through the web app when one is given. Signing in
        # stays on the gateway: the web app signs in through a form action, not this API.
        through_web = bool(WEB) and token is not None and address is not None
        base = WEB[hash(address) % len(WEB)] if through_web else BASE
        request = urllib.request.Request(base + path, data=json.dumps(body).encode() if body is not None else None, method=method)
        request.add_header("Content-Type", "application/json")
        if method != "GET":
            request.add_header("Idempotency-Key", str(uuid.uuid4()))
        if through_web:
            request.add_header("Cookie", "ac_access=" + token)
            request.add_header("Origin", args.origin)
        elif token:
            request.add_header("Authorization", "Bearer " + token)
        if address:
            request.add_header("X-Forwarded-For", address)
        started = time.perf_counter()
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                status, raw, headers = response.status, response.read(), response.headers
        except urllib.error.HTTPError as error:
            status, raw, headers = error.code, error.read(), error.headers
        except (urllib.error.URLError, TimeoutError) as error:
            status, raw, headers = 0, str(error).encode(), {}
        elapsed = time.perf_counter() - started
        if status in (429, 503) and attempt < 5:
            time.sleep(float(headers.get("Retry-After", "1")) + random.random())
            continue
        if step:
            with lock:
                timings.setdefault(step, []).append(elapsed)
        if expect is not None and status != expect:
            raise RuntimeError(f"{step or path}: HTTP {status} {raw[:200]!r}")
        return json.loads(raw) if raw else None
    raise RuntimeError(f"{step or path}: still throttled after retries")


def import_students(admin, tenant, department):
    organization = call("POST", "/tenant/v1/placement-organizations", {"code": f"LT{RUN}", "legal_name": f"LOADTEST-{RUN}"}, token=admin, expect=201)
    placement = call("POST", f"/tenant/v1/placement-organizations/{organization['id']}/departments",
                     {"code": "LT", "name": "Load test placement"}, token=admin, expect=201)
    batch = call("POST", f"/tenant/v1/tenants/{tenant}/batches", {"department_id": department, "code": f"LT{RUN}",
                 "name": f"LOADTEST-{RUN}", "academic_year": "2026-2027"}, token=admin, expect=201)
    time.sleep(5)  # the batch reaches the user service over NATS

    accounts = []
    for start in range(0, args.students, 500):
        chunk = [{"roll_number": f"LT{RUN}{n:05d}", "name": f"Load Student {n}"} for n in range(start, min(args.students, start + 500))]
        body = {"batch_id": batch["id"], "college_department_id": department,
                "placement_department_id": placement["id"], "students": chunk}
        # The new placement department reaches the user service's permissions over NATS; until then it answers 403.
        for wait in range(60, -1, -1):
            try:
                imported = call("POST", f"/user/v1/tenants/{tenant}/students/import", body, token=admin, expect=201)
                break
            except RuntimeError as error:
                if "HTTP 403" not in str(error) or not wait:
                    raise
                time.sleep(2)
        accounts += [(a["roll_number"], a["password"]) for a in imported["imported"]]
    print(f"{len(accounts)} students imported into batch LOADTEST-{RUN}")
    return batch, accounts


def setup():
    words = open(args.credentials).read().split()
    email, password = words[:2]
    admin = call("POST", "/identity/v1/auth/login", {"identifier": email, "password": password}, expect=200)
    admin = admin["access_token"]
    tenant = call("GET", "/tenant/v1/tenants", token=admin, expect=200)["items"][0]["id"]
    department = call("GET", f"/tenant/v1/tenants/{tenant}/departments", token=admin, expect=200)["items"][0]["id"]
    kept = None
    if args.accounts and os.path.exists(args.accounts):
        with open(args.accounts) as file:
            kept = json.load(file)
    # Students survive between runs on one stack; a reset gives the college a new id, so stale files are ignored.
    if kept and kept["tenant"] == tenant and len(kept["accounts"]) >= args.students:
        batch, accounts = {"id": kept["batch"]}, kept["accounts"][:args.students]
        print(f"{len(accounts)} students reused from {args.accounts}")
    else:
        batch, accounts = import_students(admin, tenant, department)
        if args.accounts:
            with open(os.open(args.accounts, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as file:
                json.dump({"tenant": tenant, "batch": batch["id"], "accounts": accounts}, file)

    question = call("POST", "/question-bank/v1/questions", {
        "slug": f"loadtest-{RUN.lower()}", "title": "Triangle number", "prompt_markdown": "Print n(n+1)/2.",
        "difficulty": "easy", "supported_languages": ["python3"], "time_limit_ms": 2000, "memory_limit_kib": 262144, "tags": [],
    }, token=admin, expect=201)
    version = call("PUT", f"/question-bank/v1/question-versions/{question['question_version']['id']}/tests",
                   {"expected_question_version": question["question_version"]["version"], "tests": TESTS}, token=admin, expect=200)
    # Publishing needs a model solution that passes every test (ADR-0047).
    checks = f"/question-bank/v1/question-versions/{version['id']}/model-checks"
    call("POST", checks, {"language": "python3", "source": "n = int(input())\nprint(n * (n + 1) // 2)\n"}, token=admin, expect=202)
    for _ in range(60):
        done = call("GET", checks, token=admin, expect=200)
        if done and done[0]["lifecycle_state"] != "queued":
            break
        time.sleep(1)
    assert done and done[0]["verdict"] == "accepted", done
    call("POST", f"/question-bank/v1/question-versions/{version['id']}/publish", {"expected_question_version": version["version"]}, token=admin, expect=200)

    policy = call("POST", f"/assessment/v1/tenants/{tenant}/proctor-policies", {"name": f"Load test {RUN}"}, token=admin, expect=201)
    policy_version = call("POST", f"/assessment/v1/tenants/{tenant}/proctor-policies/{policy['id']}/versions",
                          {"expected_policy_version": policy["version"], "policy": {"seb_required": False}}, token=admin, expect=201)
    call("POST", f"/assessment/v1/tenants/{tenant}/proctor-policy-versions/{policy_version['id']}/publish", {}, token=admin, expect=200)
    exam = call("POST", f"/assessment/v1/tenants/{tenant}/exams", {"external_reference": f"LOADTEST-{RUN}"}, token=admin, expect=201)
    iso = lambda seconds: time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(seconds))
    opens = time.time() + 30
    exam_version = call("POST", f"/assessment/v1/tenants/{tenant}/exams/{exam['id']}/versions", {
        "expected_exam_version": exam["version"], "title": f"Load test {RUN}", "instructions_markdown": "Load test.",
        "opens_at": iso(opens), "closes_at": iso(opens + 4 * 3600), "duration_seconds": 3 * 3600,
        "proctor_policy_version_id": policy_version["id"]}, token=admin, expect=201)
    path = f"/assessment/v1/tenants/{tenant}/exam-versions/{exam_version['id']}"
    content = lambda: call("GET", path, token=admin, expect=200)["content_version"]
    section = call("POST", f"{path}/sections", {"expected_content_version": content(), "position": 1, "title": "Coding",
                   "instructions_markdown": "", "time_limit_seconds": None}, token=admin, expect=201)
    item = call("POST", f"{path}/sections/{section['id']}/items", {"expected_content_version": content(), "position": 1,
                "question_version_id": version["id"], "maximum_score": "10"}, token=admin, expect=201)
    call("POST", f"{path}/publish", {"expected_content_version": content()}, token=admin, expect=200)
    call("POST", f"{path}/assignment-rules", {"target_type": "batch", "target_id": batch["id"],
         "available_from": exam_version["opens_at"], "available_until": exam_version["closes_at"], "accommodations": {}},
         token=admin, expect=201)
    print(f"exam LOADTEST-{RUN} published; it opens at {exam_version['opens_at']}")
    wait_until_ready(tenant, exam_version["id"], accounts[-1])
    return tenant, exam_version["id"], item["id"], accounts, opens


# The exam screen's own pace for a pending result (frontend/src/lib/poll.ts).
POLL_DELAYS = (0.1, 0.1, 0.15, 0.2, 0.25, 0.4, 0.6, 1.0)


def wait_until_ready(tenant, exam_version_id, account):
    """Waits until the last student imported can see the exam: permissions reach the services over NATS, and a
    large import takes longer than the exam's opening delay. Nothing here is timed."""
    roll, password = account
    address = "10.99.0.1"
    for _ in range(150):
        try:
            token = call("POST", "/identity/v1/auth/login", {"identifier": roll, "password": password}, address=address, expect=200)["access_token"]
            listed = call("GET", f"/assessment/v1/tenants/{tenant}/candidate-assignments", token=token, address=address, expect=200)
            if any(a.get("exam_version_id") == exam_version_id for a in listed["items"]):
                return
        except RuntimeError as error:
            if "HTTP 503" not in str(error) and "HTTP 403" not in str(error):
                raise
        time.sleep(2)
    raise RuntimeError("the exam never reached the last student")


def poll(path, token, address, done, step):
    started = time.perf_counter()
    attempt = -1
    while time.perf_counter() - started < 900:
        attempt += 1
        time.sleep(POLL_DELAYS[attempt] if attempt < len(POLL_DELAYS) else 1.5 if attempt < 20 else 3)
        found = call("GET", path, token=token, address=address, expect=200)
        if done(found):
            with lock:
                timings.setdefault(step, []).append(time.perf_counter() - started)
            return found
    raise RuntimeError(f"{step}: no verdict after 15 minutes")


def student(index, roll, password, tenant, exam_version_id, item_id):
    # One address per student, as from a lab machine behind nginx.
    address = f"10.{100 + index // 65536}.{index // 256 % 256}.{index % 256}"
    token = call("POST", "/identity/v1/auth/login", {"identifier": roll, "password": password}, address=address, expect=200, step="sign in")["access_token"]
    assignments = None
    for _ in range(60):
        assignments = call("GET", f"/assessment/v1/tenants/{tenant}/candidate-assignments", token=token, address=address, expect=200, step="exam list")
        mine = [a for a in assignments["items"] if a.get("exam_version_id") == exam_version_id]
        if mine:
            break
        time.sleep(2)
    else:
        raise RuntimeError("the exam never reached the student")
    attempts = f"/submission/v1/tenants/{tenant}/attempts"
    attempt = call("POST", attempts, {"candidate_assignment_id": mine[0]["id"]}, token=token, address=address, expect=201, step="start")
    call("GET", f"{attempts}/{attempt['id']}/paper", token=token, address=address, expect=200, step="paper")
    version = attempt["version"]
    for draft in (SOLUTION[:20], SOLUTION[:40], SOLUTION):
        saved = call("PUT", f"{attempts}/{attempt['id']}/answers/{item_id}", {"language": "python3", "source": draft,
                     "expected_attempt_version": version}, token=token, address=address, expect=201, step="autosave")
        version = saved.get("attempt_version", version)
        time.sleep(random.uniform(1, 4))
    for _ in range(args.runs):
        started = call("POST", f"{attempts}/{attempt['id']}/items/{item_id}/runs", {"language": "python3", "source": SOLUTION},
                       token=token, address=address, expect=202, step="run")
        run = poll(f"{attempts}/{attempt['id']}/runs/{started['id']}", token, address,
                   lambda found: found["lifecycle_state"] in ("completed", "failed", "cancelled"), "run verdict")
        if run["lifecycle_state"] != "completed":
            raise RuntimeError(f"run ended {run['lifecycle_state']}")
        time.sleep(random.uniform(2, 8))
    submissions = f"{attempts}/{attempt['id']}/items/{item_id}/submissions"
    submitted = call("POST", submissions, token=token, address=address, expect=202, step="submit question")
    poll(submissions, token, address,
         lambda listed: any(s["id"] == submitted["id"] and s["lifecycle_state"] in ("completed", "failed") for s in listed["items"]),
         "submission verdict")
    call("POST", f"{attempts}/{attempt['id']}/submit", {"expected_attempt_version": version}, token=token, address=address,
         expect=202, step="end test")


def percentile(values, p):
    ordered = sorted(values)
    return ordered[min(len(ordered) - 1, int(p / 100 * len(ordered)))]


def main():
    if args.sitting:
        with open(args.sitting) as file:
            tenant, exam_version_id, item_id, accounts, opens = json.load(file)
        accounts = accounts[args.offset:args.offset + args.students]
    else:
        tenant, exam_version_id, item_id, accounts, opens = setup()
    time.sleep(max(0, opens + 2 - time.time()))
    print(f"{len(accounts)} students arriving over {args.ramp:.0f}s, {args.runs} runs each\n")
    started = time.time()

    skipped = []

    def one(indexed):
        index, (roll, password) = indexed
        time.sleep(index * args.ramp / max(1, len(accounts)))
        if args.max_failures and len(errors) >= args.max_failures:
            skipped.append(roll)
            return
        try:
            student(args.offset + index, roll, password, tenant, exam_version_id, item_id)
        except Exception as error:  # every failure is counted and reported
            with lock:
                errors.append(f"{roll}: {error}")

    with ThreadPoolExecutor(max_workers=len(accounts)) as pool:
        list(pool.map(one, enumerate(accounts)))

    result = {"students": len(accounts), "finished": len(accounts) - len(errors) - len(skipped), "skipped": len(skipped),
              "seconds": time.time() - started, "timings": timings, "errors": errors}
    if args.json:
        with open(args.json, "w") as file:
            json.dump(result, file)
    sys.exit(report(result))


def report(result):
    """Prints one table for the run and the failures grouped by kind; returns the exit status."""
    print(f"{'step':<20}{'count':>7}{'p50':>9}{'p95':>9}{'p99':>9}{'max':>9}  seconds")
    for step in ("sign in", "exam list", "start", "paper", "autosave", "run", "run verdict", "submit question", "submission verdict", "end test"):
        values = result["timings"].get(step, [])
        if values:
            print(f"{step:<20}{len(values):>7}{statistics.median(values):>9.3f}{percentile(values, 95):>9.3f}"
                  f"{percentile(values, 99):>9.3f}{max(values):>9.3f}")
    print(f"\n{result['finished']} of {result['students']} students finished in {result['seconds']:.0f}s"
          + (f"; {result['skipped']} never started because the run gave up" if result["skipped"] else ""))
    kinds = collections.Counter(re.sub(r"[0-9a-f]{8}-[0-9a-f-]{27}", "<id>", error.split(": ", 1)[-1])[:160] for error in result["errors"])
    for kind, count in kinds.most_common(10):
        print(f"ERROR x{count}: {kind}")
    return 0 if result["finished"] == result["students"] else 1


def split(processes):
    """Runs one sitting from several generator processes, so one Python process is not the limit, and adds them up."""
    with tempfile.TemporaryDirectory() as folder:
        # One exam for everybody: it is set up here, and each generator brings its share of the students.
        sitting = os.path.join(folder, "sitting.json")
        with open(os.open(sitting, os.O_WRONLY | os.O_CREAT, 0o600), "w") as file:
            json.dump(setup(), file)
        running, offset = [], 0
        for number in range(processes):
            share = args.students // processes + (number < args.students % processes)
            output = os.path.join(folder, f"{number}.json")
            command = [sys.executable, os.path.abspath(__file__), *sys.argv[1:], "--students", str(share), "--processes", "1",
                       "--offset", str(offset), "--json", output, "--sitting", sitting,
                       "--max-failures", str(-(-args.max_failures // processes))]
            log = open(os.path.join(folder, f"{number}.log"), "w+")
            running.append((subprocess.Popen(command, stdout=log, stderr=subprocess.STDOUT), output, log))
            offset += share
        total = {"students": args.students, "finished": 0, "skipped": 0, "seconds": 0, "timings": {}, "errors": []}
        for process, output, log in running:
            process.wait()
            if not os.path.exists(output):  # it failed before any student started
                log.seek(0)
                total["errors"].append("generator: " + (log.read().strip().splitlines() or ["no output"])[-1])
                continue
            with open(output) as file:
                part = json.load(file)
            for key in ("finished", "skipped"):
                total[key] += part[key]
            total["seconds"] = max(total["seconds"], part["seconds"])
            total["errors"] += part["errors"]
            for step, values in part["timings"].items():
                total["timings"].setdefault(step, []).extend(values)
    return report(total)


if __name__ == "__main__":
    processes = args.processes or max(1, -(-args.students // 2000))
    if processes > 1:
        sys.exit(split(processes))
    main()
