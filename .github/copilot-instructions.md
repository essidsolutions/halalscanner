# HalalScanner MVP working agreement

Follow AGENTS.md including version-specific Expo docs. For W000–W026 default to one task. When the user requests AUTO, the full queue in tasks/README.md is the requested task. Its continuation policy overrides all per-file "execute only" and "stop after" wording, including W000–W012. Complete one scoped handoff then immediately advance. No routine approval between tasks. Read its prompt and the relevant PROJECT_STATUS.md entry. Check prerequisites against the checkout. Preserve user edits, Expo mobile and web, five locales, RTL, themes and accessibility. No runtime AI, paid services, secrets, production deployment or destructive database operations. Keep datasets, credentials, personal scans and uploads out of Git. Use local fixtures and reversible migrations.

## Token and credit discipline

- Start with the cheapest capable available coding model. Use a stronger reasoning model only for a specific unresolved correctness, security or migration issue. Record the reason. Respect the user's credit cap and pause before exceeding it or switching to a paid tier.
- Reuse the last handoff. Search symbols first, read small relevant sections and inspect the diff. Avoid repeated repository scans, full logs, entire datasets, parallel agents and unrelated refactors. Never paste secrets. Summarize failures with the smallest reproducible case.
- Run targeted tests first and all necessary integration, regression and safety checks before completion. After two failed attempts at the same issue, reassess and record the blocker before spending further credits on retries. Never skip validation to save tokens.
- Append one row to docs/AI_USAGE.md per run with task, date, model, observed input/output tokens, credits, tests, outcome and escalation. Use "unavailable" for missing telemetry. Never estimate actual usage.
- Update PROJECT_STATUS.md with task state, evidence, remaining risks and next ID. Keep the handoff under 150 words. Distinguish passed, failed and unrun checks. Do not mark unverified work complete. In AUTO stop only at the queue boundary or a genuine global blocker. Commit or push only on explicit request.

## Evidence

Separate product identity from dietary assessment. Missing, stale, unsupported or conflicting evidence cannot establish halal. Certification requires verified product scope and validity. Keep provenance and review history. Test the same cases across clients and server.
