# Agent workflow

## Orchestration

- Split non-trivial work across multiple subagents with small, non-overlapping slices rather than delegating an entire multi-feature build to a single subagent.
- Typical slices: routing/shell changes, one feature's UI, that feature's state/logic, and e2e coverage. Run independent slices in parallel and sequence the ones that touch the same files.
- The orchestrating agent owns the plan, integration, review, build, and end-to-end verification.
- Subagents implement only. They do not run builds, Playwright, linters, or other checks; the orchestrator runs all verification and fixes what fails.
