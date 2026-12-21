# Writing style

How docs in this repo should read. Applies to README, docs/, and
anything written for judges. Code comments too, where practical.

## Tone

Write like an engineer leaving notes for the next person on the
project. Casual is fine. Short sentences. Say what the thing does,
what broke, what to watch out for. If a sentence sounds like a
product launch or a LinkedIn post, rewrite it.

Good: "Fluent Bit cannot regex-replace values, so string redaction
goes in a Lua filter."
Bad: "Leveraging Lua's powerful scripting capabilities, we seamlessly
handle string redaction."

## Rules

- Plain ASCII where possible. No em dashes, no arrows, no tick or
  cross symbols, no emoji. Use a hyphen or a full stop instead.
- No AI filler words: delve, leverage, seamless, robust, cutting-edge,
  game-changer, "in today's fast-paced world", "it's important to
  note", "furthermore", "moreover". Just say the thing.
- No rule-of-three lists for effect. If there are two things, list
  two things.
- Headings are plain and specific. "Setup" beats "Getting started on
  your journey".
- Numbers and limits come with a source or a date checked. If it is
  not verified, write UNVERIFIED next to it.
- Do not oversell. If a feature is partial, say what it does not do.
  Never claim the tool guarantees no leakage; rules redact, Jev
  scores, that is the honest version.
- UK spelling (organise, sanitise) is fine and preferred.
- Commands, file paths, model IDs and config snippets stay exact.
  Style never changes a command.

## Quick check before committing docs

1. Read it out loud. Would you say it to a teammate?
2. Search the file for non-ASCII characters and remove them.
3. Check every claim is either true in the code or marked as planned.
