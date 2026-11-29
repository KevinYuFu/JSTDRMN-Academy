import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { contentCacheLife, contentTags, eachContentTag } from "./content-tags";

function functionBody(source: string, name: string) {
  const marker = `function ${name}`;
  let start = source.indexOf(marker);
  while (start >= 0 && /[A-Za-z0-9_]/.test(source[start + marker.length] ?? "")) {
    start = source.indexOf(marker, start + marker.length);
  }
  if (start < 0) return "";
  const rest = source.slice(start + 1);
  const next = rest.search(/\n(?:export )?(?:async )?function /);
  return next < 0 ? source.slice(start) : source.slice(start, start + 1 + next);
}

function refreshArgument(file: string, name: string) {
  const body = functionBody(readFileSync(file, "utf8"), name);
  const calls = body.match(/refreshContent\(/g);
  assert.equal(calls?.length, 1, `${name} should refresh once`);
  const match = body.match(/refreshContent\((.*)\)/);
  return (match?.[1] ?? "").replace(/\s+/g, " ").trim();
}

function walk(dir: string, out: string[] = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (name.endsWith(".ts") || name.endsWith(".tsx")) out.push(path);
  }
  return out;
}

describe("content cache tags", () => {
  it("keeps a shared read fresh for about an hour", () => {
    assert.equal(contentCacheLife.stale, 300);
    assert.equal(contentCacheLife.revalidate, 3600);
    assert.equal(contentCacheLife.expire, 3601);
    assert.ok(contentCacheLife.expire > contentCacheLife.revalidate);
  });

  it("maps each save to the tags that read changes", () => {
    const slugs = ["dj-bootcamp", "fb2b"];
    const saves = [
      { file: "app/actions.ts", name: "addLesson", argument: "[contentTags.lessons(course.id)]", tags: [contentTags.lessons("crs_dj")], strings: ["lessons:crs_dj"] },
      { file: "app/actions.ts", name: "addCohort", argument: "[contentTags.cohorts, contentTags.course(course.slug)]", tags: [contentTags.cohorts, contentTags.course("dj-bootcamp")], strings: ["cohorts", "course:dj-bootcamp"] },
      { file: "app/actions.ts", name: "saveMentor", argument: "[contentTags.mentors]", tags: [contentTags.mentors], strings: ["mentors"] },
      { file: "app/actions.ts", name: "setMentorActive", argument: "[contentTags.mentors]", tags: [contentTags.mentors], strings: ["mentors"] },
      { file: "app/actions.ts", name: "saveEvent", argument: "[contentTags.events]", tags: [contentTags.events], strings: ["events"] },
      { file: "app/actions.ts", name: "saveEventType", argument: "[contentTags.events]", tags: [contentTags.events], strings: ["events"] },
      { file: "app/lead-copy-actions.ts", name: "saveSessionsCopy", argument: '[contentTags.pageCopy("sessions"), contentTags.mentors]', tags: [contentTags.pageCopy("sessions"), contentTags.mentors], strings: ["page-copy:sessions", "mentors"] },
      { file: "app/lead-copy-actions.ts", name: "saveEventsCopy", argument: '[contentTags.pageCopy("events"), contentTags.events]', tags: [contentTags.pageCopy("events"), contentTags.events], strings: ["page-copy:events", "events"] },
      { file: "app/lead-copy-actions.ts", name: "saveSkillCopy", argument: "[contentTags.skillTree]", tags: [contentTags.skillTree], strings: ["skill-tree"] },
      { file: "app/skill-tree-actions.ts", name: "refresh", argument: "[contentTags.skillTree]", tags: [contentTags.skillTree], strings: ["skill-tree"] },
      { file: "app/program-edit-actions.ts", name: "savePrograms", argument: "[contentTags.courses, ...slugs.map((slug) => contentTags.course(slug))]", tags: [contentTags.courses, ...slugs.map((slug) => contentTags.course(slug))], strings: ["courses", "course:dj-bootcamp", "course:fb2b"] },
    ];
    assert.equal(saves.length, 11);
    for (const save of saves) {
      assert.equal(refreshArgument(save.file, save.name), save.argument, save.name);
      assert.deepEqual(save.tags, save.strings, save.name);
    }
  });

  it("updates each tag once", () => {
    const seen: string[] = [];
    eachContentTag(["courses", "courses", "", "course:dj-bootcamp"], (tag) => seen.push(tag));
    assert.deepEqual(seen, ["courses", "course:dj-bootcamp"]);
  });
});

describe("content cache boundary", () => {
  it("keeps use cache in lib/content.ts", () => {
    const cachedFiles = ["app", "lib", "components"]
      .flatMap((dir) => walk(dir))
      .filter((file) => !file.endsWith(".test.ts") && readFileSync(file, "utf8").includes('"use cache";'));
    assert.deepEqual(cachedFiles, ["lib/content.ts"]);
    const source = readFileSync("lib/content.ts", "utf8");
    const store = readFileSync("lib/skill-tree-store.ts", "utf8");
    assert.equal(source.includes("use cache: remote"), false);
    assert.equal(source.includes("use cache: private"), false);
    assert.equal(store.includes('"use cache"'), false);
    assert.equal(store.includes("next/cache"), false);
    assert.equal(store.includes('from "./db"'), false);
  });
});
