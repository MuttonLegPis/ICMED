## Deferred Items

- `src/App.test.ts` "Home rechecks the date when the window becomes visible, and stops its timer" fails in most runs
  status: open
  **What:** `vi.getTimerCount()` is 1 instead of 0 after unmount. It also failed, intermittently, on the untouched tree of 2456527 (before plan 02-02), so `npm test` is not reliably green.
  **Where to fix:** plan 02-03 replaces the Home area this test covers.
