import assert from "node:assert/strict";
import test from "node:test";

import { exportConfig } from "../lib/exporters.ts";
import { PRESETS } from "../lib/presets.ts";
import { cleanLogs } from "../lib/rules.ts";
import { DEFAULT_PROFILE, type LogLine } from "../lib/types.ts";

function line(raw: Record<string, unknown>): LogLine {
  return { id: "t-1", raw, source: "paste" };
}

test("redacts JWTs and bearer tokens, masks emails", () => {
  const { lines, findings } = cleanLogs(
    [line({ message: "auth Bearer abcdefgh12345678 for jane.doe@example.co.uk" })],
    DEFAULT_PROFILE,
  );
  const message = String(lines[0].raw["message"]);
  assert.ok(!message.includes("abcdefgh12345678"));
  assert.ok(message.includes("j***@example.co.uk"));
  assert.equal(findings.length, 2);
});

test("removes sensitive keys at any depth, case-insensitively", () => {
  const { lines } = cleanLogs(
    [line({ user: { Email: "a@b.co", Password: "x" }, Authorization: "Bearer abcdefgh12345678" })],
    DEFAULT_PROFILE,
  );
  const user = lines[0].raw["user"] as Record<string, unknown>;
  assert.equal(user["Password"], undefined);
  assert.equal(lines[0].raw["Authorization"], undefined);
});

test("drops healthchecks by path and user agent", () => {
  const { lines, dropped } = cleanLogs(
    [line({ path: "/health?ready=1" }), line({ path: "/orders" })],
    DEFAULT_PROFILE,
  );
  assert.equal(dropped.length, 1);
  assert.equal(lines.length, 1);
});

test("toggles off means untouched", () => {
  const off = { redactSecrets: false, maskEmails: false, maskUkPii: false, dropHealthchecks: false, removeSensitiveKeys: [] };
  const raw = { path: "/health", message: "mail a@b.co" };
  const { lines, findings } = cleanLogs([line(raw)], off);
  assert.deepEqual(lines[0].raw, raw);
  assert.equal(findings.length, 0);
});

test("every preset produces findings and leaves no fake secret behind", () => {
  for (const preset of PRESETS) {
    const { lines, findings } = cleanLogs(preset.lines, DEFAULT_PROFILE);
    assert.ok(findings.length > 0, preset.id);
    const text = JSON.stringify(lines);
    assert.ok(!/eyJ[\w-]+\.[\w-]+\.[\w-]+/.test(text), preset.id);
    assert.ok(!text.includes("AKIAIOSFODNN7EXAMPLE"), preset.id);
    assert.ok(!text.includes("hunter2"), preset.id);
  }
});

test("exports are filters only — no match/output sections", () => {
  const out = exportConfig(DEFAULT_PROFILE);
  assert.ok(out.fluentBit.includes("[FILTER]"));
  assert.ok(!out.fluentBit.includes("[OUTPUT]"));
  assert.ok(out.fluentBit.includes("guard.lua"));
  assert.ok(out.fluentBitLua.includes("guard_redact"));
  assert.ok(out.fluentd.includes("<filter **>"));
  assert.ok(!out.fluentd.includes("<match"));
});

test("findings never carry a full secret", () => {
  const secret = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3AAAA";
  const { findings } = cleanLogs([line({ message: `token ${secret}` })], DEFAULT_PROFILE);
  assert.ok(findings.every((f) => !f.before.includes(secret)));
});

test("findings hide short secrets and emails whole, not truncated", () => {
  const { findings } = cleanLogs(
    [line({ user: { password: "hunter2-not-real", email: "sam.patel@example.com" },
            message: "key AKIAIOSFODNN7EXAMPLE failed" })],
    DEFAULT_PROFILE,
  );
  const text = JSON.stringify(findings);
  assert.ok(!text.includes("hunter2"));
  assert.ok(!text.includes("sam.patel"));
  assert.ok(!text.includes("AKIAIOSFODNN7EXAMPLE"));
});

test("compound sensitive keys are removed, lookalikes kept", () => {
  const { lines } = cleanLogs(
    [line({ access_token: "a", nested: { client_secret: "b", user_password: "c" },
            token_count: 42, secretary: "Sam" })],
    DEFAULT_PROFILE,
  );
  const raw = lines[0].raw;
  assert.equal(raw["access_token"], undefined);
  const nested = raw["nested"] as Record<string, unknown>;
  assert.equal(nested["client_secret"], undefined);
  assert.equal(nested["user_password"], undefined);
  assert.equal(raw["token_count"], 42);
  assert.equal(raw["secretary"], "Sam");
});

test("exports cover every healthcheck path and secret pattern", () => {
  const out = exportConfig(DEFAULT_PROFILE);
  for (const path of ["/health", "/healthz", "/ready", "/live", "/ping"]) {
    assert.ok(out.fluentBit.includes(`Exclude path ${path}`), path);
  }
  assert.ok(out.fluentBitLua.includes("sensitive"));
  assert.ok(out.fluentd.includes("Bearer"));
  assert.ok(out.fluentd.includes("AKIA|ASIA"));
});

test("redacts NI numbers, postcodes and Luhn-valid cards only", () => {
  const { lines, findings } = cleanLogs(
    [line({ message: "ni AB 12 34 56 C, home SW1A 1AA, card 4242 4242 4242 4242, order 1234 5678 9012 3456" })],
    DEFAULT_PROFILE,
  );
  const message = String(lines[0].raw["message"]);
  assert.ok(message.includes("[REDACTED_NI]"));
  assert.ok(message.includes("[REDACTED_POSTCODE]"));
  assert.ok(message.includes("[REDACTED_CARD]"));
  assert.ok(message.includes("1234 5678 9012 3456")); // fails Luhn, left alone
  assert.equal(findings.filter((f) => f.ruleId.startsWith("pii.")).length, 3);
});
