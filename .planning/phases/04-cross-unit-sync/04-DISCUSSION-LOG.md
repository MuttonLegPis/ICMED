# Phase 4: Cross-Unit Sync - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md.

**Date:** 2026-12-30
**Areas discussed:** Sync failing, Incoming changes, Wrong PC clock, Closing with unsent

| Area | Question | Options | Chosen |
|------|----------|---------|--------|
| Sync failing | Online but sync fails | 4th state / Show as Offline / Offline with details | 4th state |
| Sync failing | Session cannot sync | Say why + fix / Say why only / Plain "Not syncing" | Say why + fix |
| Sync failing | Server refuses one record | Skip and flag / Stop and show error / You decide | Skip and flag |
| Incoming changes | Changes arrive on an open screen | At once, quietly (recommended) / Refresh notice / Only when reopened | Refresh notice |
| Incoming changes | Newer edit of the visit being written | Mine wins / Warn and choose / Replace at once | Mine wins |
| Incoming changes | Older local edit loses | Silent / Show a notice | Silent |
| Wrong PC clock | PC clock is off | Warn and keep syncing / Stop syncing / Correct the times | Warn and keep syncing |
| Closing with unsent | Close with unsent changes | Try then warn / Warn only / Close silently | Try then warn |

## Claude's Discretion

Clock threshold, wording and placement, retry timing and close wait.

## Deferred Ideas

None.
