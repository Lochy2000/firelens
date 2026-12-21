// Bundled synthetic batches. These teach the tool in one screen and
// are the fallback when Nova is unavailable (see docs/plan.md).
// All values are fake; the "secrets" are shaped like real ones so the
// rules have something honest to catch.

import type { LogLine } from "./types.ts";

export interface Preset {
  id: string;
  title: string;
  blurb: string;
  lines: LogLine[];
}

function line(preset: string, n: number, raw: Record<string, unknown>): LogLine {
  return { id: `${preset}-${n}`, raw, source: "preset" };
}

export const PRESETS: Preset[] = [
  {
    id: "leaked-jwt",
    title: "Leaked JWT",
    blurb: "An auth header and a bearer token end up in plain log lines.",
    lines: [
      line("leaked-jwt", 1, {
        level: "info", service: "api", path: "/orders", status: 200,
        authorization: "Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3AAAA",
        message: "order fetched for jane.doe@example.co.uk",
      }),
      line("leaked-jwt", 2, {
        level: "warn", service: "api", path: "/login", status: 401,
        message: "failed login, token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhZG1pbiJ9.signaturepart123456 rejected",
      }),
      line("leaked-jwt", 3, {
        level: "info", service: "api", path: "/health", status: 200,
        user_agent: "ELB-HealthChecker/2.0",
      }),
    ],
  },
  {
    id: "sqli-probe",
    title: "SQL injection probe",
    blurb: "Attack traffic mixed with a leaked AWS access key in an error.",
    lines: [
      line("sqli-probe", 1, {
        level: "warn", service: "web", path: "/search?q=' OR 1=1 --", status: 400,
        ip: "203.0.113.7", message: "blocked suspicious query",
      }),
      line("sqli-probe", 2, {
        level: "error", service: "worker", status: 500,
        message: "S3 upload failed using key AKIAIOSFODNN7EXAMPLE, retrying",
      }),
      line("sqli-probe", 3, {
        level: "info", service: "web", path: "/healthz", status: 200,
      }),
    ],
  },
  {
    id: "gdpr-dump",
    title: "UK GDPR dump",
    blurb: "A debug line prints a whole user record, password included.",
    lines: [
      line("gdpr-dump", 1, {
        level: "debug", service: "accounts",
        user: { email: "sam.patel@example.com", password: "hunter2-not-real", plan: "pro", ni: "AB 12 34 56 C", postcode: "SW1A 1AA" },
        message: "loaded profile for sam.patel@example.com",
      }),
      line("gdpr-dump", 2, {
        level: "info", service: "accounts", path: "/profile", status: 200,
        message: "profile updated",
      }),
    ],
  },
];
