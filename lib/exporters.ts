// FireLens extra-config fragments, generated from the same profile
// the workbench applied. Filters only - a match/output in the custom
// fragment would shadow FireLens's generated output (verified facts).
//
// Fluent Bit is primary (AWS-recommended router, provided image).
// Its modify filter cannot regex-replace values, so string redaction
// goes in a Lua filter that walks every string field; the fragment
// references guard.lua, which we export alongside it.
// Fluentd is secondary: record_transformer with Ruby gsub.

import type { GuardrailProfile } from "./types.ts";

export interface Exports {
  fluentBit: string;
  fluentBitLua: string;
  fluentd: string;
}

export function exportConfig(profile: GuardrailProfile): Exports {
  return {
    fluentBit: fluentBitFragment(profile),
    fluentBitLua: guardLua(profile),
    fluentd: fluentdFragment(profile),
  };
}

function fluentBitFragment(profile: GuardrailProfile): string {
  const parts = [
    "# FireLens Guard - extra config fragment (filters only).",
    "# Point FireLens config-file-value at this file; keep guard.lua beside it.",
  ];
  if (profile.dropHealthchecks) {
    parts.push(
      "",
      "[FILTER]",
      "    Name    grep",
      "    Match   *",
      "    Exclude path /health",
      "    Exclude path /healthz",
      "    Exclude path /ready",
      "    Exclude path /live",
      "    Exclude path /ping",
      "    Exclude user_agent ELB-HealthChecker",
    );
  }
  if (profile.removeSensitiveKeys.length > 0) {
    parts.push("", "[FILTER]", "    Name    modify", "    Match   *");
    for (const key of profile.removeSensitiveKeys) {
      parts.push(`    Remove  ${key}`);
    }
  }
  if (profile.redactSecrets || profile.maskEmails || profile.maskUkPii) {
    parts.push(
      "",
      "[FILTER]",
      "    Name    lua",
      "    Match   *",
      "    script  guard.lua",
      "    call    guard_redact",
    );
  }
  return parts.join("\n") + "\n";
}

function guardLua(profile: GuardrailProfile): string {
  const subs: string[] = [];
  const sensitive = profile.removeSensitiveKeys
    .map((k) => k.toLowerCase().replace(/[-_]/g, ""));
  if (profile.redactSecrets) {
    subs.push(
      '    s = s:gsub("eyJ[%w_-]+%.[%w_-]+%.[%w_-]+", "[REDACTED_JWT]")',
      '    s = s:gsub("[Bb]earer%s+[%w._~+/=-]+", "Bearer [REDACTED]")',
      '    s = s:gsub("AKIA[%u%d]+", "[REDACTED_AWS_KEY]")',
      '    s = s:gsub("ASIA[%u%d]+", "[REDACTED_AWS_KEY]")',
    );
  }
  if (profile.maskEmails) {
    subs.push(
      '    s = s:gsub("([%w._%%+-])[%w._%%+-]*@([%w.-]+%.%a+)", "%1***@%2")',
    );
  }
  if (profile.maskUkPii) {
    // Lua patterns are weaker than regex: NI/postcode shapes are
    // approximate, and cards are shape-only here (no Luhn in Lua).
    // The workbench rules in lib/rules.ts are the precise version.
    subs.push(
      '    s = s:gsub("%u%u%s?%d%d%s?%d%d%s?%d%d%s?[A-D]", "[REDACTED_NI]")',
      '    s = s:gsub("%u%u?%d[%w]?%s%d%u%u", "[REDACTED_POSTCODE]")',
    );
  }
  return [
    "-- FireLens Guard redaction. Mirrors lib/rules.ts - keep in sync.",
    "local function clean(s)",
    ...subs,
    "    return s",
    "end",
    "",
    "local sensitive = { " +
      sensitive.map((k) => `["${k}"] = true`).join(", ") + " }",
    "local function walk(v)",
    '    if type(v) == "string" then return clean(v) end',
    '    if type(v) == "table" then',
    "        for k, item in pairs(v) do",
    '            local key = type(k) == "string" and k:lower():gsub("[-_]", "") or nil',
    "            if key and sensitive[key] then v[k] = nil else v[k] = walk(item) end",
    "        end",
    "    end",
    "    return v",
    "end",
    "",
    "function guard_redact(tag, timestamp, record)",
    "    return 1, timestamp, walk(record)",
    "end",
    "",
  ].join("\n");
}

function fluentdFragment(profile: GuardrailProfile): string {
  const parts = [
    "# FireLens Guard - extra config fragment (filters only).",
    "# Fluentd is the secondary router; Fluent Bit is AWS-recommended.",
    "# Note: record_transformer rewrites the log field only. For nested",
    "# JSON fields use the Fluent Bit export, whose Lua filter walks",
    "# every string and removes sensitive keys at any depth.",
  ];
  if (profile.dropHealthchecks) {
    parts.push(
      "",
      "<filter **>",
      "  @type grep",
      "  <exclude>",
      "    key path",
      "    pattern ^/(health|healthz|ready|live|ping)$",
      "  </exclude>",
      "</filter>",
    );
  }
  // One chained log rewrite: two `log` keys in one <record> would
  // overwrite each other, silently dropping the first redaction.
  const subs: string[] = [];
  if (profile.redactSecrets) {
    subs.push(
      ".gsub(/eyJ[\\w-]+\\.[\\w-]+\\.[\\w-]+/, '[REDACTED_JWT]')",
      ".gsub(/Bearer\\s+[\\w.~+\/=\-]+/i, 'Bearer [REDACTED]')",
      ".gsub(/\\b(?:AKIA|ASIA)[A-Z0-9]{16}\\b/, '[REDACTED_AWS_KEY]')",
    );
  }
  if (profile.maskEmails) {
    subs.push(".gsub(/([\\w.+-])[\\w.+-]*@([\\w.-]+\\.[A-Za-z]+)/, '\\\\1***@\\\\2')");
  }
  if (profile.maskUkPii) {
    subs.push(
      ".gsub(/\\b[A-CEGHJ-PR-TW-Z]{2}\\s?\\d{2}\\s?\\d{2}\\s?\\d{2}\\s?[A-D]\\b/i, '[REDACTED_NI]')",
      ".gsub(/\\b[A-Z]{1,2}\\d[A-Z\\d]?\\s*\\d[A-Z]{2}\\b/i, '[REDACTED_POSTCODE]')",
    );
  }
  const records = subs.length > 0
    ? [`    log \${record['log'].to_s${subs.join("")}}`]
    : [];
  if (records.length > 0 || profile.removeSensitiveKeys.length > 0) {
    parts.push("", "<filter **>", "  @type record_transformer", "  enable_ruby true");
    if (profile.removeSensitiveKeys.length > 0) {
      parts.push(`  remove_keys ${profile.removeSensitiveKeys.join(",")}`);
    }
    if (records.length > 0) {
      parts.push("  <record>", ...records, "  </record>");
    }
    parts.push("</filter>");
  }
  return parts.join("\n") + "\n";
}
