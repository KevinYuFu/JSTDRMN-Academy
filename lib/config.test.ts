import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { paymentsAllowed } from "./config";

const saved = process.env.VERCEL_ENV;

describe("paymentsAllowed", () => {
  afterEach(() => {
    if (saved === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = saved;
  });

  it("is off on a Vercel preview, which shares the production database", () => {
    process.env.VERCEL_ENV = "preview";
    assert.equal(paymentsAllowed(), false);
  });

  it("is on locally and in production", () => {
    delete process.env.VERCEL_ENV;
    assert.equal(paymentsAllowed(), true);
    process.env.VERCEL_ENV = "production";
    assert.equal(paymentsAllowed(), true);
  });
});
