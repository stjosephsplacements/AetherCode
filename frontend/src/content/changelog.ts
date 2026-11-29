export type ChangeTag = "Platform" | "UI" | "Security" | "Compilers";

export type Release = { date: string; title: string; tags: ChangeTag[]; changes: string[] };

/** Newest first. Written for students and staff, from the merged changes on GitHub. */
export const RELEASES: Release[] = [
  {
    date: "2026-11-29",
    title: "A redesigned platform and guided exam setup",
    tags: ["UI", "Platform", "Security", "Compilers"],
    changes: [
      "New design across the public site, the student pages, the staff console and the administrator console.",
      "New navigation on the public site: a floating bar with wider menus that preview each page.",
      "Setting up an exam is now four steps: details, questions, review and publish, then students. Drafts continue where you left them.",
      "Pick several questions from the bank at once, with search and filters, and see the total marks as you go.",
      "Before publishing, a checklist points out anything to fix, and publishing asks you to confirm.",
      "A new exam form suggests the closing time and keeps what you typed if saving fails.",
      "The questions page has clearer difficulty colours, shows folders only when you use them, and fits phones better.",
      "Question writing tools from the intake app, including a statement preview, are now in the staff console.",
      "Colleges can add their own branding beside AetherCode from the console.",
      "A public status page shows how each part of the service is doing.",
      "Sign-in no longer asks for authenticator codes.",
      "Department staff and mentors now see the students of their own department or batch only.",
      "Placement officers can see colleges, departments and batches.",
      "Judging handles several submissions at once, with a higher submission limit for large exams.",
      "Fixed a code run that could wait five minutes because its result was lost.",
      "Fixed batch progress staying empty, report exports being refused and multiple-choice exams missing from some reports.",
      "One-time passwords now stay on screen until you close the window that shows them.",
      "Busy pages wait and try again instead of failing.",
      "Fixed talent cards leaving out the student's name and dates, and form fields looking different on some pages.",
      "The cookie notice is simpler.",
    ],
  },
  {
    date: "2026-11-22",
    title: "Pear and Rich Black",
    tags: ["UI"],
    changes: [
      "Fresh brand palette: Rich Black with Pear in dark mode; Laurel Leaf–dominant light mode with Rich Black text and a darkened Pear accent.",
    ],
  },
  {
    date: "2026-11-19",
    title: "A calmer look, and a new licence",
    tags: ["UI", "Platform"],
    changes: [
      "A softer teal palette in light and dark themes, with a simpler home page.",
      "AetherCode is now proprietary software, licensed to colleges. Earlier versions stay available under their original licence to those who already received them.",
    ],
  },
  {
    date: "2026-10-28",
    title: "A new look, and clearer privacy controls",
    tags: ["UI", "Security"],
    changes: [
      "Fresh design in light and dark themes, with a theme switch in your account menu.",
      "Cookie settings: analytics only load after you say yes, and exam IDs are removed from page addresses first.",
      "Public help, status, security, privacy and terms pages.",
    ],
  },
  {
    date: "2026-10-27",
    title: "Safer exam lockdown",
    tags: ["Security"],
    changes: [
      "Safe Exam Browser launch passwords must be long and random; weak ones are refused at start-up.",
      "Code-scanning findings fixed across the web app and services.",
    ],
  },
  {
    date: "2026-10-23",
    title: "Execution engine and editor fixes",
    tags: ["Compilers", "UI"],
    changes: [
      "Judge now runs on the AetherCode Execution Engine.",
      "Fixed the code editor failing to load in some deployments.",
      "A round of security hardening across services.",
    ],
  },
  {
    date: "2026-10-22",
    title: "Placements, profiles and results export",
    tags: ["Platform", "UI"],
    changes: [
      "Placement officers can filter candidates and export the list.",
      "Student profiles, resume page and progress tracking.",
      "Exam results export for staff.",
    ],
  },
  {
    date: "2026-10-05",
    title: "Exams locked to Safe Exam Browser",
    tags: ["Security", "Platform"],
    changes: [
      "Exams can require Safe Exam Browser, with every request's key checked against its exact URL.",
      "The server keeps each student's timer and submits automatically when time is up.",
      "Run code against the sample tests before you submit.",
      "AetherCode was released for colleges to run on their own servers.",
    ],
  },
  {
    date: "2026-10-04",
    title: "Grading end to end",
    tags: ["Compilers", "Platform"],
    changes: [
      "Submissions are graded against weighted test cases, with scores per question.",
      "C, C++17, Java, Python 3, JavaScript and Go enabled in the judge.",
    ],
  },
];
