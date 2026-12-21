# Setup guide

Four signups, in this order. Tick each box as you go.
Total time: roughly 30–45 minutes. Total cost to start: a few dollars
of TypeSafe credit; everything else is free to open.

Never paste a password or API key into chat. When a stage is done,
just say which stage you're on.

---

## Stage 1 — AWS Builder ID (~5 min, free, no card)

This is your public profile for the competition. It is separate from
an AWS account.

1. Go to [builder.aws.com](https://builder.aws.com) and click **Sign in**.
2. Choose **Create a new AWS Builder ID**.
3. Enter your email, then the verification code AWS emails you.
4. Set a password and pick your **alias** (username). Choose carefully —
   it becomes your public profile address:
   `builder.aws.com/community/@youralias`
5. Add a photo and a one-line bio if you like. Optional, but judges
   may look at the profile.

- [ ] Builder ID created. Alias: __________

## Stage 2 — Register for the hackathon (~2 min, free)

1. Open the
   [Amplify Your Ideas page](https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae)
   while signed in with your Builder ID.
2. Click register/join and confirm. One entry per person, category
   **#workplace-efficiency** (you can usually pick this at submission;
   if it asks now, choose that one).

- [ ] Registered for Amplify Your Ideas

## Stage 3 — AWS account (~15 min, card needed, $100 credit)

This is where the app will actually run (Amplify) and where Nova
Micro lives (Bedrock).

1. Go to [aws.amazon.com](https://aws.amazon.com) → **Create account**.
   - If offered two paths, pick the **standard/advanced** signup, not
     the new project-based one. The new one is region-limited and may
     not unlock Amplify/Bedrock properly — not worth the risk.
2. Email + account name (e.g. `lochlann-firelens`), verify the code.
3. Choose **Personal** account type, fill in contact details.
4. Add a payment card. AWS places a temporary **$1 hold** for 3–5
   days to verify it; you are not charged while on the Free plan.
5. Verify your phone number with the code they send.
6. Pick the **Free plan** if asked. New accounts get **$100 credit**
   at signup, plus up to $100 more for trying services (a Bedrock
   prompt and creating a budget each count).
7. Once in the console, set a safety net:
   **Billing → Budgets → Create budget → monthly cost budget, $5**,
   alert to your email. Amplify's Basic plan pauses rather than
   billing overage, but Bedrock bills separately, so this matters.

- [ ] AWS account created, on Free plan
- [ ] $5 budget alert set

What happens next (with me, once you say the account exists): I
install the AWS CLI here, install the Amplify skill
(`aws agent-toolkit add-skill --skill-name aws-amplify`) and capture
that output as proof-of-skill, then we do a first Nova Micro test
call to settle the region (Ireland vs London) and deploy a
hello-world to Amplify preview. You'll sign in when it asks; I never
see your password.

## Stage 4 — TypeSafe account + Jev key (~10 min, a few dollars)

Jev is the auditor. No free credits, but it costs $0.042 per million
input tokens (half price on jev-1.16.0 until 31 Dec), so a few
dollars covers the whole build and demo.

1. Go to [console.typesafe.ai](https://console.typesafe.ai) and sign
   in with Google or an email code. No password to create.
2. Add credit: **Settings → Billing**
   ([console.typesafe.ai/settings/billing](https://console.typesafe.ai/settings/billing)),
   add a small amount (e.g. $5). Leave **auto-recharge off**.
3. Create the key: [console.typesafe.ai/keys](https://console.typesafe.ai/keys)
   → create key, name it `firelens`. Copy it into your password
   manager straight away — it may only be shown once.
4. Request zero data retention (so pasted log lines aren't kept):
   use the support form, category
   **"Privacy & data (ZDR, data deletion)" → "Enable zero data
   retention (ZDR)"**, include your organisation ID (shown in console
   settings). It's free. Background:
   [TypeSafe help centre](https://help.typesafe.ai/articles/9520184411).
   Message you can paste:
   > Hi — building a public log-security workbench for the AWS
   > Amplify hackathon. Log lines users paste are sent to Jev for
   > scoring. Please enable zero data retention on my organisation.

- [ ] TypeSafe account created, credit added, auto-recharge off
- [ ] API key created and saved in password manager
- [ ] ZDR requested

The key itself never goes in the repo or chat. When we wire Jev up,
it goes into Amplify as a secret
(`aws amplifygen3 var set --secret`) through a secure prompt.

---

## After the signups

Tell me which stages are done and I'll take it from there:

1. Install AWS CLI + Amplify skill here, capture proof-of-skill.
2. First Nova Micro call — settles Ireland vs London region.
3. First Jev call on a preset batch — checks the response shape.
4. Next.js scaffold + hello-world deploy to Amplify preview, then
   production.

## Reference (the detail behind the steps)

- Amplify deploy/agent docs:
  [docs.aws.amazon.com/amplify](https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.html)
- Jev pricing/billing:
  [help.typesafe.ai](https://help.typesafe.ai/articles/5187202169-how-much-does-jev-cost)
  — default limits 100k tokens/sec, 80 requests/sec, far above demo
  needs.
- Verified facts and open questions:
  `.agents/context/verified-facts.md`, `docs/plan.md`.
