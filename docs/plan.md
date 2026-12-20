# Plan

Deadline: 15 Jan 2027 11:59pm PT (16 Jan 07:59 UK). Submit by 14 Jan.
Deliverables: live free-tier Amplify app, public repo + README, <3-min demo video (verbal competition mention, `#AWSAmplifyCompetition` first in description), 500+ word Builder Center article incl. running cost, proof of Amplify skill use, `#workplace-efficiency` tag.

## Phases

1. **Setup checks (gating):** AWS account + builder.aws.com profile; install AWS CLI v2 + Amplify skill (capture proof); first Nova Micro call (model access is first-invocation, verified — but confirm in chosen region); TypeSafe console key + request ZDR; decide region (eu-west-1 safest for Amplify + Nova EU profile; eu-west-2 has Nova in-region but Amplify backend region list includes it — verify by test call).
2. **Scaffold:** Next.js App Router on new Amplify, deploy hello-world to preview + production immediately. Bedrock integration pinned to Nova Micro. Jev key as secret env var.
3. **Core loop (no AI dependency):** presets + paste, deterministic rule engine, toggles, before/after UI with stub auditor, Fluent Bit/Fluentd exporters, CI config validation.
4. **AI wiring:** Jev auditor (per-log default), Nova chaos generator with schema validation + bundled fallbacks, abuse caps + kill switch.
5. **Polish:** scorecard design, error states, accessibility, README with architecture diagram.
6. **Submission:** demo video, article with cost maths, final live-URL check in incognito, submit with buffer.

## Risks

- Public model endpoints abused → caps, caching, kill switch, fallbacks.
- Basic compute allowance exhausted (builds + SSR share 5 vCPU-hours) → lean builds, few production deploys in judging month; app pauses rather than billing (verified) — monitor usage.
- Jev rate limits unknown until account exists; ZDR by support request — apply early.
- Nova JSON unreliability (no structured output on Micro, verified) → validate, repair once, fallback batch.
- Proof-of-skill format unspecified → capture everything from day one.
