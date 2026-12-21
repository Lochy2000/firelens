# Local runbook — the steps only you can run

Your AWS credentials and TypeSafe key stay on your machine. Never
paste them into chat, and never commit them. Everything below is
copy-paste; paste back only the *output* (or a screenshot), and if an
output shows an account ID you can blank it out — I don't need it.

The AWS CLI is installed on your machine as a whole, not inside the
repo. Same for Node. The repo only holds code and docs.

## 1. Check the tools

```bash
aws --version          # want 2.43.0 or newer
aws amplifygen3 help   # should print help, not an error
node --version         # want 24 or newer
git --version
```

If `aws amplifygen3` errors, update the CLI from
[aws.amazon.com/cli](https://aws.amazon.com/cli/) and try again.

## 2. Sign the CLI in to your AWS account

```bash
aws login
```

Follow the browser prompt. Then check it worked:

```bash
aws sts get-caller-identity
```

You should see your account details. Don't paste this one back.

## 3. Install the Amplify skill (proof-of-skill)

```bash
aws agent-toolkit add-skill --skill-name aws-amplify
```

Screenshot or copy the output and send me that — the competition
wants proof the skill was used, format unspecified, so we capture it.

## 4. Get the repo and run the tests

```bash
git clone https://github.com/Lochy2000/firelens.git
cd firelens
npm test
```

Want: 11 passing. (Already cloned? `git pull` instead.)

## 5. First Nova Micro call — settles the region

Try London first:

```bash
aws bedrock-runtime converse --region eu-west-2 \
  --model-id amazon.nova-micro-v1:0 \
  --messages '[{"role":"user","content":[{"text":"Reply with the word: ok"}]}]' \
  --inference-config '{"maxTokens":20}'
```

- Works → region is **eu-west-2**, model `amazon.nova-micro-v1:0`.
- Error about on-demand throughput → try the EU profile in Ireland:

```bash
aws bedrock-runtime converse --region eu-west-1 \
  --model-id eu.amazon.nova-micro-v1:0 \
  --messages '[{"role":"user","content":[{"text":"Reply with the word: ok"}]}]' \
  --inference-config '{"maxTokens":20}'
```

- "Account is currently being verified" → new accounts sometimes
  need up to ~2 hours. Wait and retry; tell me if it persists.
- Paste me the output or the error text. Cost: well under a cent.

## 6. First Jev call

Set the key in your terminal only (replace the placeholder; this
stays on your machine):

```bash
export TYPESAFE_API_KEY="paste-your-key-here"
curl -s https://api.typesafe.ai/v1/systemone \
  -H "Authorization: Bearer $TYPESAFE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"jev-1.16.0","state":{"log":"login failed for jane@example.co.uk"},"questions":{"has_pii":{"type":"noul","instructions":"Does this log contain personal data?"}}}'
```

Paste me the JSON response (it contains no secrets). If the question
format is rejected, paste the error — I'll adjust it against the
docs. Close the terminal afterwards if you want the key gone from
the session.

## 7. Deploy (after I push the Next.js scaffold)

Not yet — the scaffold comes from me first. When it lands, the
commands will be, from inside the repo folder:

```bash
npm run build            # must pass locally first
aws amplifygen3 local init --app firelens-guard
aws amplifygen3 deploy                       # preview URL
aws amplifygen3 deploy --env production      # only when preview looks right
```

`local init` only writes `amplify.jsonc` on your machine; nothing is
created in AWS until `deploy`. Commit `amplify.jsonc` when it
appears — or tell me and I'll fold it in.
