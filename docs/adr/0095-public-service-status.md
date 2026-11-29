# 0095. Public service status

Date: 2026-11-28

## Status

Accepted. Amends [0050](0050-realtime-gateway-websocket.md), which gave service
health to college and platform administrators only.

## Context

The public status page could say only whether the website and "everything behind
the gateway" were up. The owner wants students and staff to see which service is
failing, live, without signing in.

## Decision

The gateway can serve its health snapshot anonymously at `GET /api/status`,
turned on with `GATEWAY_PUBLIC_STATUS=on`. It is off by default, so a college
that licenses AetherCode discloses nothing new unless its operator chooses to.

- The body is the snapshot ADR-0050 already defines: for each upstream its
  name, configured description, readiness and response time, plus the time of
  the probe. It has no addresses, versions, error text, queue figures or tenant
  data.
- A request reads the prober's latest snapshot from memory. It never probes an
  upstream, so the route cannot amplify anonymous traffic into service load.
- The WebSocket and `GET /api/realtime/services` keep ADR-0050's rules.

## Consequences

- Where it is on, anyone who can reach the site learns the service names, which
  of them are down and how quickly they answer. That tells an attacker when
  something is struggling; the service names are already described on the
  architecture page.
- Services the gateway does not route to, such as the judge, are not listed.
- The web app reads the route from its server and shows the per-service list
  when it exists, and the two overall checks when it does not.
- Turning it on in a deployment is an operator action: set the variable on the
  gateway and restart it.
