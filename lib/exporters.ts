// FireLens extra-config fragments, generated from the same profile
// the workbench applied. No match/output here - that would shadow
// FireLens's generated output (verified facts).
//
// FireLens delivers a JSON log line as an escaped string in the `log`
// field, so both exports parse it first. Without that, key removal and
// healthcheck drops have nothing to match.
//
// Neither router can clean every nested field with its stock filters,
// so each export has a small script beside it: guard.lua for Fluent
// Bit (primary, AWS-recommended), a filter plugin for Fluentd.

import {
  AWS_ACCESS_KEY, BEARER, CARD_CANDIDATE, EMAIL, HEALTHCHECK_PATHS, JWT,
  NI_NUMBER, SENSITIVE_SUFFIXES, UK_POSTCODE, normaliseKey,
} from "./rules.ts";
import type { GuardrailProfile } from "./types.ts";

export interface Exports {
  fluentBit: string;
  fluentBitLua: string;
  fluentd: string;
  fluentdPlugin: string;
}

export function exportConfig(profile: GuardrailProfile): Exports {
  return {
    fluentBit: fluentBitFragment(profile),
    fluentBitLua: guardLua(profile),
    fluentd: fluentdFragment(profile),
    fluentdPlugin: guardRuby(profile),
  };
}

const PATH_FIELDS = ["path", "url", "request_path"];
const AGENT_FIELDS = ["user_agent", "userAgent"];
// Anchored: a bare /health would also drop /healthcare/orders.
const HEALTHCHECK_REGEX =
  `^/(${[...HEALTHCHECK_PATHS].map((p) => p.slice(1)).join("|")})(\\?|$)`;

function needsScript(profile: GuardrailProfile): boolean {
  return profile.redactSecrets || profile.maskEmails || profile.maskUkPii ||
    profile.removeSensitiveKeys.length > 0;
}

function sensitiveKeys(profile: GuardrailProfile): string[] {
  return profile.removeSensitiveKeys.map(normaliseKey);
}

function sensitiveSuffixes(profile: GuardrailProfile): string[] {
  return profile.removeSensitiveKeys.length > 0 ? SENSITIVE_SUFFIXES : [];
}

function fluentBitFragment(profile: GuardrailProfile): string {
  const parts = [
    "# FireLens Guard - extra config fragment (no outputs).",
    "# Point FireLens config-file-value at this file.",
    "# Copy guard.lua into the image at /fluent-bit/configs/guard.lua.",
    "",
    "[SERVICE]",
    "    Parsers_File /fluent-bit/parsers/parsers.conf",
    "",
    "# Turn a JSON string in `log` into fields. Other lines pass through.",
    "[FILTER]",
    "    Name    parser",
    "    Match   *",
    "    Key_Name log",
    "    Parser  json",
    "    Reserve_Data True",
  ];
  if (profile.dropHealthchecks) {
    parts.push(
      "",
      "[FILTER]",
      "    Name    grep",
      "    Match   *",
      ...PATH_FIELDS.map((f) => `    Exclude ${f} ${HEALTHCHECK_REGEX}`),
      ...AGENT_FIELDS.map((f) => `    Exclude ${f} ELB-HealthChecker`),
    );
  }
  if (needsScript(profile)) {
    parts.push(
      "",
      "[FILTER]",
      "    Name    lua",
      "    Match   *",
      "    script  /fluent-bit/configs/guard.lua",
      "    call    guard_redact",
    );
  }
  return parts.join("\n") + "\n";
}

// Lua patterns have no {n}, so repeat the class by hand.
function times(cls: string, n: number): string {
  return cls.repeat(n);
}

const LUA_CARDS = String.raw`local function luhn_ok(digits)
    if #digits < 13 or #digits > 19 then return false end
    local sum, double = 0, false
    for i = #digits, 1, -1 do
        local d = digits:byte(i) - 48
        if double then
            d = d * 2
            if d > 9 then d = d - 9 end
        end
        sum = sum + d
        double = not double
    end
    return sum % 10 == 0
end

-- Find runs of digits with single spaces or hyphens between them.
local function redact_cards(s)
    local out, i = {}, 1
    while i <= #s do
        if s:find("^%d", i) then
            local j = i
            while true do
                if s:find("^%d", j + 1) then j = j + 1
                elseif s:find("^[ -]%d", j + 1) then j = j + 2
                else break end
            end
            local run = s:sub(i, j)
            local digits = run:gsub("%D", "")
            local joined = (i > 1 and s:find("^[%w_]", i - 1)) or s:find("^[%w_]", j + 1)
            out[#out + 1] = (not joined and luhn_ok(digits)) and "[REDACTED_CARD]" or run
            i = j + 1
        else
            out[#out + 1] = s:sub(i, i)
            i = i + 1
        end
    end
    return table.concat(out)
end
`;

function guardLua(profile: GuardrailProfile): string {
  const subs: string[] = [];
  const sub = (pattern: string, replacement: string) =>
    subs.push(`    s = s:gsub("${pattern}", "${replacement}")`);
  const end = "%f[^%w_]"; // same job as \b after a word character
  const start = "%f[%w_]";

  // Same order as cleanString in lib/rules.ts.
  if (profile.redactSecrets) {
    const part = times("[%w_-]", 8) + "[%w_-]*";
    sub(`${start}eyJ${part}%.${part}%.${part}`, "[REDACTED_JWT]");
    const tok = "[%w._~+/=-]";
    sub(`${start}[Bb][Ee][Aa][Rr][Ee][Rr]%s+${times(tok, 8)}${tok}*`, "Bearer [REDACTED]");
    for (const prefix of ["AKIA", "ASIA"]) {
      sub(`${start}${prefix}${times("[A-Z0-9]", 16)}${end}`, "[REDACTED_AWS_KEY]");
    }
  }
  if (profile.maskUkPii) {
    const ni = "[A-CEGHJ-PR-TW-Za-ceghj-pr-tw-z]";
    sub(`${start}${ni}${ni}%s?%d%d%s?%d%d%s?%d%d%s?[A-Da-d]${end}`, "[REDACTED_NI]");
    sub(`${start}%a%a?%d%w?%s*%d%a%a${end}`, "[REDACTED_POSTCODE]");
    subs.push("    s = redact_cards(s)");
  }
  if (profile.maskEmails) {
    sub("([%w._%%+-])[%w._%%+-]*@([%w.-]+%.%a%a+)", "%1***@%2");
  }

  return [
    "-- FireLens Guard redaction. Mirrors lib/rules.ts - keep in sync.",
    ...(profile.maskUkPii ? [LUA_CARDS] : []),
    "local function clean(s)",
    ...subs,
    "    return s",
    "end",
    "",
    "local sensitive = { " +
      sensitiveKeys(profile).map((k) => `[${JSON.stringify(k)}] = true`).join(", ") + " }",
    "local suffixes = { " +
      sensitiveSuffixes(profile).map((s) => JSON.stringify(s)).join(", ") + " }",
    "",
    "local function is_sensitive(name)",
    '    local k = name:lower():gsub("[-_]", "")',
    "    if sensitive[k] then return true end",
    "    for _, suffix in ipairs(suffixes) do",
    "        if #k > #suffix and k:sub(-#suffix) == suffix then return true end",
    "    end",
    "    return false",
    "end",
    "",
    "local function walk(v)",
    '    if type(v) == "string" then return clean(v) end',
    '    if type(v) == "table" then',
    "        for k, item in pairs(v) do",
    '            if type(k) == "string" and is_sensitive(k) then',
    "                v[k] = nil",
    "            else",
    "                v[k] = walk(item)",
    "            end",
    "        end",
    "    end",
    "    return v",
    "end",
    "",
    "-- 2 = record changed, keep the original timestamp.",
    "function guard_redact(tag, timestamp, record)",
    "    return 2, timestamp, walk(record)",
    "end",
    "",
  ].join("\n");
}

function fluentdFragment(profile: GuardrailProfile): string {
  const parts = [
    "# FireLens Guard - extra config fragment (filters only).",
    "# Fluentd is the secondary router; Fluent Bit is AWS-recommended.",
    "# Copy guard.rb into your Fluentd image's plugin directory as",
    "# filter_firelens_guard.rb (/fluentd/plugins in the official image).",
    "",
    "# Turn a JSON string in `log` into fields. Other lines pass through.",
    "# time_key names a field that does not exist, so an app's own `time`",
    "# value is kept and cannot make the parse fail.",
    "<filter **>",
    "  @type parser",
    "  key_name log",
    "  reserve_data true",
    "  reserve_time true",
    "  remove_key_name_field true",
    "  emit_invalid_record_to_error false",
    "  <parse>",
    "    @type json",
    "    time_key __firelens_guard_unused",
    "  </parse>",
    "</filter>",
  ];
  if (profile.dropHealthchecks) {
    const exclude = (key: string, pattern: string) => [
      "  <exclude>",
      `    key ${key}`,
      `    pattern /${pattern.replaceAll("/", "\\/")}/`,
      "  </exclude>",
    ];
    parts.push(
      "",
      "<filter **>",
      "  @type grep",
      ...PATH_FIELDS.flatMap((f) => exclude(f, HEALTHCHECK_REGEX)),
      ...AGENT_FIELDS.flatMap((f) => exclude(f, "ELB-HealthChecker")),
      "</filter>",
    );
  }
  if (needsScript(profile)) {
    parts.push("", "<filter **>", "  @type firelens_guard", "</filter>");
  }
  return parts.join("\n") + "\n";
}

// %r{} rather than /.../ because BEARER contains a slash, which would
// end a Ruby regex literal early.
function ruby(re: RegExp): string {
  return `%r{${re.source}}${re.flags.includes("i") ? "i" : ""}`;
}

function guardRuby(profile: GuardrailProfile): string {
  const subs: string[] = [];
  const sub = (re: RegExp, replacement: string) =>
    subs.push(`      s = s.gsub(${ruby(re)}, "${replacement}")`);

  // Same order as cleanString in lib/rules.ts.
  if (profile.redactSecrets) {
    sub(JWT, "[REDACTED_JWT]");
    sub(BEARER, "Bearer [REDACTED]");
    sub(AWS_ACCESS_KEY, "[REDACTED_AWS_KEY]");
  }
  if (profile.maskUkPii) {
    sub(NI_NUMBER, "[REDACTED_NI]");
    sub(UK_POSTCODE, "[REDACTED_POSTCODE]");
    subs.push(
      `      s = s.gsub(${ruby(CARD_CANDIDATE)}) { |m| luhn_ok?(m.delete(" -")) ? "[REDACTED_CARD]" : m }`,
    );
  }
  if (profile.maskEmails) {
    subs.push(
      `      s = s.gsub(${ruby(EMAIL)}) { |m| m[0] + "***@" + m.split("@").last }`,
    );
  }

  // Single quotes: Ruby would interpolate "#{...}" in a double-quoted key.
  const list = (items: string[]) =>
    items.map((s) => `'${s.replace(/[\\']/g, "\\$&")}'`).join(", ");

  return [
    "# FireLens Guard redaction. Mirrors lib/rules.ts - keep in sync.",
    'require "fluent/plugin/filter"',
    "",
    "module Fluent::Plugin",
    "  class FirelensGuardFilter < Filter",
    '    Fluent::Plugin.register_filter("firelens_guard", self)',
    "",
    `    SENSITIVE = [${list(sensitiveKeys(profile))}].freeze`,
    `    SUFFIXES = [${list(sensitiveSuffixes(profile))}].freeze`,
    "",
    "    def filter(tag, time, record)",
    "      walk(record)",
    "    end",
    "",
    "    private",
    "",
    "    def walk(value)",
    "      case value",
    "      when String then clean(value)",
    "      when Array then value.map { |item| walk(item) }",
    "      when Hash",
    "        value.each_with_object({}) do |(k, item), out|",
    "          out[k] = walk(item) unless sensitive?(k.to_s)",
    "        end",
    "      else value",
    "      end",
    "    end",
    "",
    "    def sensitive?(name)",
    '      k = name.downcase.delete("_-")',
    "      SENSITIVE.include?(k) || SUFFIXES.any? { |s| k.length > s.length && k.end_with?(s) }",
    "    end",
    "",
    "    def clean(value)",
    "      s = value.scrub",
    ...subs,
    "      s",
    "    end",
    "",
    "    def luhn_ok?(digits)",
    "      sum = digits.reverse.each_char.with_index.sum do |c, i|",
    "        d = c.to_i",
    "        d *= 2 if i.odd?",
    "        d > 9 ? d - 9 : d",
    "      end",
    "      digits.length.between?(13, 19) && sum % 10 == 0",
    "    end",
    "  end",
    "end",
    "",
  ].join("\n");
}
