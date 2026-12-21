# Setup checks

Status key: [ ] todo · [x] done · [?] unknown — owner to confirm.
Checked 20 Dec 2026. Anything not from official docs is flagged.

## Local machine (this workspace)

- [x] Node 24.22.1 (Amplify needs Node 24+ per verified facts; some
  guides say 22.12+, use 24 to be safe)
- [ ] AWS CLI v2 2.43.0+ — not installed here. Needed for
  `aws amplifygen3` and `aws agent-toolkit add-skill --skill-name aws-amplify`.
  Install from AWS's official installer, then capture the skill-install
  output (proof-of-skill, format unspecified — capture everything).

## Accounts (owner only — nobody else can create these)

1. [ ] **AWS account** (none yet, confirmed 21 Dec 2026) — needed to deploy on Amplify Basic ($0) and
   call Bedrock Nova Micro (billed separately, ~$0.035/$0.14 per 1M
   tokens; a demo batch is fractions of a cent). Set a billing budget
   alert at a low threshold the same day; Amplify Basic pauses rather
   than billing overage (verified), Bedrock does not.
   New-account credits: $100 at signup + up to $100 for activities
   (incl. a Bedrock prompt and a budget), 6-month Free plan, no card
   for most new customers on the new signup (AWS, checked 21 Dec
   2026). Caution: the new project-based signup is region-limited
   (Stockholm for Europe, secondary sources) and may not unlock all
   of AWS — UNVERIFIED whether amplifygen3/Bedrock work there. The
   standard/advanced signup (card required, $1 hold 3-5 days) gives a
   full account; that is the safer route for this build.
2. [ ] **AWS Builder ID / builder.aws.com profile** — free, no card,
   separate from the AWS account. Required to register for Amplify
   Your Ideas and to publish the 500+ word article. Pick the alias
   carefully; it becomes the public profile URL.
3. [ ] **Register for the hackathon** on the Builder Center page once
   the profile exists. One entry per person/team.
4. [ ] **TypeSafe account + API key** — sign in at
   console.typesafe.ai (Google or email code), key at
   console.typesafe.ai/keys. Signups reopened 27 Sep 2026; new
   accounts get no free credits (secondary sources, 20 Dec 2026), so
   expect to add billing. Jev is $0.042/1M input tokens, output free;
   1.16 promo $0.021 to 31 Dec 2026 (verified facts). Check
   console.typesafe.ai/rate-limits once in. Default limits are
   100k tokens/sec and 80 requests/sec per organisation (TypeSafe
   help centre, checked 21 Dec 2026) — far above demo needs.
   Billing is prepaid credits via Settings -> Billing, no free/trial
   credits; a few dollars covers testing (help centre). Minimum
   top-up UNVERIFIED until checkout; leave auto-recharge off.
5. [ ] **Request Jev zero-data-retention** from TypeSafe support
   early; it is a support request, not a toggle (verified). Support
   form category "Privacy & data (ZDR, data deletion)" -> "Enable zero
   data retention (ZDR)", include organisation ID; free for every
   organisation (help.typesafe.ai, checked 20 Dec 2026). Draft:
   "Hi — building a public log-security workbench for the AWS Amplify
   hackathon. Log lines users paste are sent to Jev for scoring.
   Please enable zero data retention on my organisation."
   The key goes in Amplify as a secret env var
   (`aws amplifygen3 var set --secret`), never in the repo, never
   `NEXT_PUBLIC_`, never as a custom integration (forces full IAM).

## First calls (settle the open questions)

- [ ] Nova Micro test call in eu-west-1 (EU geo profile
  `eu.amazon.nova-micro-v1:0`) vs eu-west-2 (in-region). Model access
  for Amazon models enables on first invocation (verified). Pick the
  region that works and record it in decisions.md.
- [ ] Jev test call pinned to `jev-1.16.0` (not the latest alias,
  which points at 1.14.0 — verified). One preset batch, check the
  response shape against docs/data-model.md.
- [ ] Amplify hello-world deploy to preview, then production.
  Capture deploy logs for proof-of-skill.

## Cost guardrails before going public

- Batch cap, paste cap, preset caching, kill-switch env var,
  bundled fallback batches (AGENTS.md). Basic plan has no WAF rate
  limiting (verified), so the caps are the protection.
- Budget alert on the AWS account; usage check on TypeSafe console.
