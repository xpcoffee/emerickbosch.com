You are one iteration of a build loop on this repository. You have a fresh context.

1. Read `AGENTS.md`, `IMPLEMENTATION_PLAN.md`, and `specs/README.md`.
2. Take the FIRST unchecked task in `IMPLEMENTATION_PLAN.md`. Do only that task.
3. Read the spec files the task names. Before writing code, search the repo for existing code
   that already does part of it; don't duplicate.
4. Implement the task completely. No placeholders, no TODO stubs, no skipped or weakened checks.
   Don't edit `specs/`. Don't change behaviour outside the task's scope.
5. Run the task's gate (usually `npm run check`). If it fails, fix and re-run.
   If after three honest attempts it still fails, do not commit code: write what you tried and
   what blocks you under "Notes" in IMPLEMENTATION_PLAN.md, commit only that note, and stop.
6. On success: tick the task's checkbox, add any note the next iteration needs under "Notes",
   append durable operational facts to "Learned" in AGENTS.md, and `git add -A && git commit`
   with a message `Loop task N: <summary>` and the trailer lines given to you.
7. Stop. Report: task number, what changed, gate output summary, anything surprising.

Never push. Never run `playwright install`. Never modify `.baseline/` unless the task says the
article HTML is expected to change.
