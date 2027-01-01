## Deferred Items

- `src/App.test.ts` "Home rechecks the date when the window becomes visible, and stops its timer" failed in most runs
  status: resolved
  **What:** `vi.getTimerCount()` was 1 instead of 0 after unmount. The timer left over was jsdom's, not Home's: removing the focused heading asks jsdom for a 16 ms frame through the faked `setTimeout`, unless an earlier frame is still pending in real time, so the count depended on timing.
  **Fixed:** plan 02-03 runs the next second of timers before counting. With Home's `clearTimeout` removed the test still fails.
