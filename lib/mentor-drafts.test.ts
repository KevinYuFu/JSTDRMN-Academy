import assert from "node:assert/strict";
import { accessSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { MENTOR_DRAFT_PUBLICATION, MENTOR_DRAFTS } from "./mentor-drafts";

const root = path.resolve(import.meta.dirname, "..");

describe("mentor draft profiles", () => {
  it("gives every draft a name, slug, bio, and Instagram link", () => {
    const slugs = MENTOR_DRAFTS.map((item) => item.slug);
    assert.ok(slugs.length > 0);
    assert.equal(new Set(slugs).size, slugs.length);
    for (const item of MENTOR_DRAFTS) {
      assert.ok(item.name.trim());
      assert.ok(item.slug.trim());
      assert.ok(item.bio.trim());
      assert.ok(item.instagramUrl.startsWith("https://"));
      assert.ok(item.instagramLabel.trim());
    }
  });

  it("serves a local portrait file for every draft", () => {
    for (const item of MENTOR_DRAFTS) {
      assert.equal(item.portraitSrc.startsWith("/mentor-draft-portraits/"), true);
      accessSync(path.join(root, "public", item.portraitSrc.slice(1)));
    }
  });

  it("stays an unpublished draft", () => {
    assert.deepEqual(MENTOR_DRAFT_PUBLICATION, {
      status: "draft",
      writesDatabase: false,
      bookable: false,
      portraitLiveReuse: "unconfirmed",
    });
  });
});
