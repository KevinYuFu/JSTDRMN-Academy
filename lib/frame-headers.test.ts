import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { describe, it } from "node:test";
import nextConfig from "../next.config";

const require = createRequire(import.meta.url);
const { getPathMatch } = require("next/dist/shared/lib/router/utils/path-match") as {
  getPathMatch: (path: string, options?: { strict?: boolean }) => (pathname: string) => false | Record<string, string>;
};

describe("anti-framing headers", () => {
  it("tell browsers no other site may frame any page, including the Lead editors", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    for (const path of ["/", "/teacher", "/teacher/mentors", "/courses/fb2b", "/api/checkout"]) {
      const headers = rules
        .filter((rule) => getPathMatch(rule.source, { strict: true })(path))
        .flatMap((rule) => rule.headers);
      assert.deepEqual(
        headers.find((h) => h.key === "X-Frame-Options"),
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        path,
      );
      assert.deepEqual(
        headers.find((h) => h.key === "Content-Security-Policy"),
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        path,
      );
    }
  });
});
