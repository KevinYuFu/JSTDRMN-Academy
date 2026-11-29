import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { env, isProduction } from "./env";

const touched = [
  "APP_URL",
  "HEADLINER_PRICE_CENTS",
  "AUTH_SECRET",
  "NEXTAUTH_SECRET",
  "AUTH_URL",
  "NEXTAUTH_URL",
  "LEAD_EMAILS",
  "TEACHER_EMAILS",
  "HUBSPOT_LIVE",
  "LOCAL_REVIEW",
  "NODE_ENV",
] as const;
const saved = Object.fromEntries(touched.map((name) => [name, process.env[name]]));

function set(values: Partial<Record<(typeof touched)[number], string | undefined>>) {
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

  it("falls back to the older alias names", () => {
    set({ AUTH_SECRET: undefined, NEXTAUTH_SECRET: "old-secret", AUTH_URL: undefined, NEXTAUTH_URL: "https://old.example" });
    assert.equal(env().AUTH_SECRET, "old-secret");
    assert.equal(env().AUTH_URL, "https://old.example");
    set({ AUTH_SECRET: "new-secret" });
    assert.equal(env().AUTH_SECRET, "new-secret");
  });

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

  it("passes local-review values through untouched", () => {
    set({ LOCAL_REVIEW: " 1 " });
    assert.equal(env().LOCAL_REVIEW, " 1 ");
  });

  it("reports production from NODE_ENV", () => {
    set({ NODE_ENV: "production" });
    assert.equal(isProduction(), true);
    set({ NODE_ENV: "development" });
    assert.equal(isProduction(), false);
  });
});
