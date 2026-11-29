// How long to wait before asking again for a grading result. Most results are ready within a few hundred
// milliseconds, so the first checks come quickly; a busy grader is asked less and less often.
const DELAYS_MS = [100, 100, 150, 200, 250, 400, 600, 1000];
const STEADY_MS = 1500;
// After about twenty seconds the grader has a queue; asking half as often keeps thousands of waiting screens from
// adding to it.
const SLOW_AFTER = 20;
const SLOW_MS = 3000;

export function pollDelay(attempt: number): number {
  return DELAYS_MS[attempt] ?? (attempt < SLOW_AFTER ? STEADY_MS : SLOW_MS);
}
