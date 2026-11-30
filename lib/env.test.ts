import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { env, isProduction } from "./env";

/** New name first, then the older alias it falls back to. */
const aliases = [
  ["AUTH_SECRET", "NEXTAUTH_SECRET"],
  ["AUTH_GOOGLE_ID", "GOOGLE_CLIENT_ID"],
  ["AUTH_GOOGLE_SECRET", "GOOGLE_CLIENT_SECRET"],
  ["AUTH_URL", "NEXTAUTH_URL"],
] as const;

/** Trimmed, blank counts as unset. */
const trimmed = [
  "APP_URL",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "HUBSPOT_PRIVATE_APP_TOKEN",
  "HUBSPOT_CLIENT_SECRET",
  "CRON_SECRET",
  "DISCORD_BOT_TOKEN",
  "BUNNY_STREAM_TOKEN_KEY",
] as const;

/** Passed through untouched for the local-review guards. */
const untouched = [
  "NODE_ENV",
  "DATABASE_URL",
  "LOCAL_REVIEW",
  "LOCAL_REVIEW_TOKEN",
  "LOCAL_REVIEW_PGDATA",
  "LOCAL_REVIEW_HOST",
  "VERCEL",
  "VERCEL_ENV",
  "VERCEL_URL",
] as const;

const touched = [
  ...aliases.flat(),
  ...trimmed,
  ...untouched,
  "HEADLINER_PRICE_CENTS",
  "LEAD_EMAILS",
  "TEACHER_EMAILS",
  "HUBSPOT_LIVE",
];
const saved = Object.fromEntries(touched.map((name) => [name, process.env[name]]));

function set(values: Record<string, string | undefined>) {
  for (const [name, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
}

afterEach(() => set(saved));

describe("env", () => {
  it("trims values and treats blank ones as unset", () => {
    set({ APP_URL: "  https://academy.example  ", AUTH_SECRET: "   " });
    assert.equal(env().APP_URL, "https://academy.example");
    assert.equal(env().AUTH_SECRET, undefined);
  });

  it("reads process.env on every call", () => {
    set({ APP_URL: "https://one.example" });
    assert.equal(env().APP_URL, "https://one.example");
    set({ APP_URL: "https://two.example" });
    assert.equal(env().APP_URL, "https://two.example");
  });

  for (const [name, alias] of aliases) {
    it(`prefers ${name} over ${alias}, and falls back to ${alias}`, () => {
      set({ [name]: "new", [alias]: "old" });
      assert.equal(env()[name], "new");
      set({ [name]: undefined });
      assert.equal(env()[name], "old");
    });
  }

  for (const name of trimmed) {
    it(`trims ${name}`, () => {
      set({ [name]: " x " });
      assert.equal(env()[name], "x");
    });
  }

  for (const name of untouched) {
    it(`passes ${name} through untouched`, () => {
      set({ [name]: " x " });
      assert.equal(env()[name], " x ");
    });
  }

  it("joins LEAD_EMAILS and TEACHER_EMAILS", () => {
    set({ LEAD_EMAILS: "a@x.com", TEACHER_EMAILS: "b@x.com" });
    assert.equal(env().LEAD_EMAILS, "a@x.com,b@x.com");
    set({ LEAD_EMAILS: undefined, TEACHER_EMAILS: undefined });
    assert.equal(env().LEAD_EMAILS, undefined);
  });

  it("parses the Headliner price as whole cents, or null", () => {
    set({ HEADLINER_PRICE_CENTS: " 2999.6 " });
    assert.equal(env().HEADLINER_PRICE_CENTS, 3000);
    set({ HEADLINER_PRICE_CENTS: "abc" });
    assert.equal(env().HEADLINER_PRICE_CENTS, null);
    set({ HEADLINER_PRICE_CENTS: "" });
    assert.equal(env().HEADLINER_PRICE_CENTS, null);
  });

  it("turns HUBSPOT_LIVE into a boolean that is only true for true", () => {
    set({ HUBSPOT_LIVE: "true" });
    assert.equal(env().HUBSPOT_LIVE, true);
    set({ HUBSPOT_LIVE: "yes" });
    assert.equal(env().HUBSPOT_LIVE, false);
  });

  it("reports production from NODE_ENV", () => {
    set({ NODE_ENV: "production" });
    assert.equal(isProduction(), true);
    set({ NODE_ENV: "development" });
    assert.equal(isProduction(), false);
  });
});
