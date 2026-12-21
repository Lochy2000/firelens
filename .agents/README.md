# Agents in this repo

Two different things get called "agents" here. Keep them apart.

**In the product:** no agent framework. Nova Micro generates dirty logs,
Jev audits them, deterministic rules clean them. That loop is sequential
and latency-sensitive; extra model calls would cost money and time without
making the output better. If a future feature genuinely needs planning or
tool use (e.g. importing a CloudWatch log group and proposing a profile),
revisit then - behind the existing interfaces in `docs/architecture.md`.

**In development:** three roles, defined in `roles/`. The evidence
(checked 20 Dec 2026) is consistent: multi-agent setups win at parallel
research and clean-context review, and lose at parallel writing, because
each writer makes implicit decisions the others cannot see. So:

- `roles/researcher.md` - read-only. Verifies facts against official
  docs, checks competitors, returns a short brief with sources.
- `roles/builder.md` - the only writer. Implements, tests, commits.
  One builder at a time, one tree.
- `roles/reviewer.md` - read-only. Fresh context, checks a finished
  change against `AGENTS.md` hard rules and the plan. Does not edit.

Rules of use:

1. Research fans out in parallel; writing never does.
2. A role brief is self-contained: goal, files in scope, what "done"
   looks like, what not to touch. The role returns a summary, not a
   transcript.
3. Anything a researcher claims goes into
   `.agents/context/verified-facts.md` with source + date, or it is
   flagged unverified. No exceptions (see `AGENTS.md`).
4. If a task is small and sequential, skip the roles and just do it.
   Roles are overhead; spend them where they pay.
