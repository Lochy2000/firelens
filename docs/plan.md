# Plan

Deadline 15 Jan 2027, 11:59pm PT, which is 16 Jan 07:59 UK time.
Aim to submit on the 14th.

What has to exist by then: live app on the Amplify free tier, public
repo with README, demo video under 3 minutes (mention the
competition out loud, `#AWSAmplifyCompetition` first in the
description), Builder Center article of 500+ words including running
cost, proof the Amplify skill was used, `#workplace-efficiency` tag.

## Phases

1. Setup. Done 21 Dec: Builder ID, registration, AWS account,
   TypeSafe account. Still to run locally (see
   `docs/local-runbook.md`): install the Amplify skill and keep the
   output, first Nova call to settle the region, first Jev call,
   ZDR request to TypeSafe.
2. Scaffold. Next.js App Router on the new Amplify. Deploy a
   hello-world to preview and production straight away so deploy
   problems show up early. Bedrock integration pinned to Nova Micro,
   Jev key as a secret env var.
3. Core loop. Mostly done: presets, paste handling, rule engine,
   toggles and exporters are built and tested in `lib/`. Left:
   workbench UI, before/after view, CI check on exported configs.
4. Model wiring. Jev auditor (one call per log line to start), Nova
   generator with schema checks and bundled fallback batches, abuse
   caps and kill switch.
5. Polish. Scorecard layout, error states, accessibility, README
   diagram.
6. Submission. Video, article with cost maths, check the live URL
   in an incognito window, submit with time to spare.

## Risks

- Public model endpoints get abused. Mitigation: caps, caching,
  kill switch, fallback batches so the demo still works with models
  off.
- Basic compute allowance runs out. Builds and SSR share
  5 vCPU-hours. Keep builds lean and avoid pointless production
  deploys during judging. The app pauses rather than billing
  (checked), but a paused app scores badly, so watch usage.
- Nova returns broken JSON. It has no structured output mode
  (checked). Validate, try one repair, fall back to a bundled
  batch.
- Proof-of-skill format is not specified. Capture everything.
