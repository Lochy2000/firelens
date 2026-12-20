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
  const off = { redactSecrets: false, maskEmails: false, dropHealthchecks: false, removeSensitiveKeys: [] };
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
