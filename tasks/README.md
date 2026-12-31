# Run the scanner MVP with Copilot

Use the master checkout. Check git status first. With a clean working tree run `git switch master` and `git pull --ff-only origin master`. Preserve any existing work and resolve divergence separately. Open this folder in VS Code. Use Agent mode and the cheapest capable model available. No AI service belongs in the scanner.

## Run one row per chat

Copy the message in the last column. Each linked file is the full executable prompt. If repository instructions are disabled, attach [.github/copilot-instructions.md](../.github/copilot-instructions.md) and [AGENTS.md](../AGENTS.md) explicitly. Keep context small.

| Task | Goal | Copilot message |
| --- | --- | --- |
| [W000](W000.md) | Documentation-only baseline | Execute tasks/W000.md only. Follow .github/copilot-instructions.md. Run required checks, record usage and handoff, then stop. |
| [W001](W001.md) | Prevent false halal | Execute tasks/W001.md only. Follow .github/copilot-instructions.md. Run required checks, record usage and handoff, then stop. |
| [W002](W002.md) | Local API and database | Execute tasks/W002.md only. Follow .github/copilot-instructions.md. Run required checks, record usage and handoff, then stop. |
| [W003](W003.md) | Fixture import | Execute tasks/W003.md only. Follow .github/copilot-instructions.md. Run required checks, record usage and handoff, then stop. |
| [W004](W004.md) | Lookup API | Execute tasks/W004.md only. Follow .github/copilot-instructions.md. Run required checks, record usage and handoff, then stop. |
| [W005](W005.md) | Rule parity | Execute tasks/W005.md only. Follow .github/copilot-instructions.md. Run required checks, record usage and handoff, then stop. |
| [W006](W006.md) | Mobile and web integration | Execute tasks/W006.md only. Follow .github/copilot-instructions.md. Run required checks, record usage and handoff, then stop. |
| [W007](W007.md) | Shared moderation | Execute tasks/W007.md only. Follow .github/copilot-instructions.md. Run required checks, record usage and handoff, then stop. |
| [W008](W008.md) | Submissions | Execute tasks/W008.md only. Follow .github/copilot-instructions.md. Run required checks, record usage and handoff, then stop. |
| [W009](W009.md) | Offline packages | Execute tasks/W009.md only. Follow .github/copilot-instructions.md. Run required checks, record usage and handoff, then stop. |
| [W010](W010.md) | Coverage benchmark | Execute tasks/W010.md only. Follow .github/copilot-instructions.md. Run required checks, record usage and handoff, then stop. |
| [W011](W011.md) | Certificates | Execute tasks/W011.md only. Follow .github/copilot-instructions.md. Run required checks, record usage and handoff, then stop. |
| [W012](W012.md) | Beta rehearsal | Execute tasks/W012.md only. Follow .github/copilot-instructions.md. Run required checks, record usage and handoff, then stop. |

## Between tasks

1. Review the diff, test evidence, PROJECT_STATUS.md and docs/AI_USAGE.md. Record actual credits from the client if available. Set a session cap if needed. Avoid repeating large outputs.
2. If blocked, stay in the same chat and send `Resume only the current task from its handoff. Fix the specific failure, rerun affected checks and update status. Stop.`
3. When satisfied, save a local checkpoint. Suggested message: `Review git status. Stage only this task’s changes and commit locally with its task ID. Do not push. Report the SHA.`
4. Start the next row in a fresh chat after prerequisites pass. Keep W003 bounded until the import is validated. W010 requires real sampling for real coverage claims. W012 does not authorize deployment.
