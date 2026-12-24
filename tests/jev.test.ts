import assert from "node:assert/strict";
import test from "node:test";

import { createJevAuditor, estimateJevCostUsd, JEV_MODEL } from "../lib/jev.ts";
import { parsePastedLogs } from "../lib/parse.ts";
import { LIMITS, type LogLine } from "../lib/types.ts";

test("parsePastedLogs accepts NDJSON and JSON arrays", () => {
  const ndjson = parsePastedLogs('{"message":"one"}\n\n{"message":"two"}\n');
  assert.equal(ndjson.error, undefined);
  assert.equal(ndjson.lines.length, 2);
  assert.equal(ndjson.lines[0].source, "paste");

  const arr = parsePastedLogs('[{"level":"info","msg":"hi"}]');
  assert.equal(arr.error, undefined);
  assert.equal(arr.lines.length, 1);
});

test("parsePastedLogs rejects invalid JSON, non-objects, and oversized batches", () => {
  assert.ok(parsePastedLogs("").error);
  assert.ok(parsePastedLogs("not json").error);
  assert.ok(parsePastedLogs('["string-not-object"]').error);

  const tooMany = Array.from({ length: LIMITS.maxBatchLines + 1 }, (_, i) =>
    JSON.stringify({ i }),
  ).join("\n");
  assert.ok(parsePastedLogs(tooMany).error?.includes(String(LIMITS.maxBatchLines)));
});

test("createJevAuditor sends jev-1.16.0 payload and parses answers + usage", async () => {
  let capturedBody: Record<string, unknown> | undefined;
  let capturedAuth = "";

  const fakeFetch: typeof fetch = async (_url, init) => {
    const headers = init?.headers as Record<string, string>;
    capturedAuth = headers["Authorization"];
    capturedBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
    return new Response(
      JSON.stringify({
        model: "jev-1.16.0",
        answers: {
          has_pii: { type: "noul", noul: 0.93 },
          has_secret: { type: "noul", noul: 0.88 },
          attack_type: {
            type: "choice",
            choice: "sqli_probe",
            probabilities: { none: 0.05, sqli_probe: 0.9 },
            confidence: 0.84,
          },
          risk_score: {
            type: "score",
            score: 2.6,
            probabilities: [0.02, 0.08, 0.2, 0.7],
            confidence: 0.76,
          },
        },
        usage: { input_tokens: 282, output_tokens: 22 },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };

  const lines: LogLine[] = [
    { id: "l-1", raw: { message: "login failed for jane@example.co.uk" }, source: "paste" },
  ];

  const auditor = createJevAuditor({ apiKey: "test-key", fetchImpl: fakeFetch });
  const result = await auditor.audit(lines);

  assert.equal(capturedAuth, "Bearer test-key");
  assert.equal(capturedBody?.["model"], JEV_MODEL);
  const questions = capturedBody?.["questions"] as Record<string, Record<string, unknown>>;
  assert.equal(typeof questions["attack_type"]["criteria"], "object");
  assert.ok(!Array.isArray(questions["attack_type"]["criteria"]));
  assert.ok(Array.isArray(questions["risk_score"]["criteria"]));
  assert.equal(result.model, "jev-1.16.0");
  assert.equal(result.usage.inputTokens, 282);
  assert.equal(result.usage.outputTokens, 22);
  assert.equal(result.verdicts[0].logId, "l-1");
  assert.equal(result.verdicts[0].hasPii, 0.93);
  assert.equal(result.verdicts[0].hasSecret, 0.88);
  assert.equal(result.verdicts[0].attackType, "sqli_probe");
  assert.equal(result.verdicts[0].riskScore, 2.6);
  assert.equal(result.verdicts[0].confidence, (0.76 + 0.84) / 2);
});

test("estimateJevCostUsd scales with input tokens", () => {
  const cost = estimateJevCostUsd(1_000_000);
  assert.equal(cost, 0.042);
  assert.equal(estimateJevCostUsd(0), 0);
});

test("incomplete Jev replies throw instead of scoring as clean", async () => {
  for (const body of ["{}", "null", '{"answers":{"has_pii":{"type":"noul","noul":0.9}}}']) {
    const auditor = createJevAuditor({
      apiKey: "test-key",
      fetchImpl: (async () => new Response(body, { status: 200 })) as typeof fetch,
    });
    await assert.rejects(
      auditor.audit([{ id: "x", raw: { message: "hi" }, source: "paste" }]),
      /missing or invalid answers/,
    );
  }
});
