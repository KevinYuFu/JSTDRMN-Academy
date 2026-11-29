import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  findNode,
  resolvedSkillPath,
  skillTree,
  skillTreeHref,
  stackFromSlug,
  unlinkedChildren,
  type SkillNode,
} from "./skill-tree";
import { isLead } from "./roles";
import {
  addChildNode,
  applyNodePatch,
  builtinSkillTree,
  draftFromFields,
  draftFromNode,
  moveNode,
  parseSkillTree,
  removeNode,
  reparentNode,
} from "./skill-tree-edit";

const routes = [[], ["community"], ["branding"], ["education"], ["dj"], ["dj", "bootcamp"], ["mashup"], ["dj", "intro-production"]];

describe("skill tree document", () => {
  it("accepts the built-in map and keeps every route", () => {
    const parsed = parseSkillTree(skillTree);
    assert.ok(parsed);
    assert.deepEqual(JSON.parse(JSON.stringify(parsed)), JSON.parse(JSON.stringify(skillTree)));
    assert.deepEqual(parseSkillTree(parsed), parsed);
    for (const slug of routes) {
      assert.deepEqual(
        stackFromSlug(slug, parsed)?.map((node) => node.id),
        stackFromSlug(slug)?.map((node) => node.id),
        slug.join("/") || "(overview)",
      );
    }
    assert.equal(unlinkedChildren(findNode("mashup") ?? skillTree).length, 0);
    assert.equal(unlinkedChildren(findNode("dj-bootcamp") ?? skillTree).length, 0);
    assert.ok(resolvedSkillPath(findNode("dj", parsed) as SkillNode));
  });

  it("rejects a broken document", () => {
    assert.equal(parseSkillTree(null), null);
    assert.equal(parseSkillTree({ id: "overview" }), null);
    const copy = structuredClone(skillTree) as SkillNode;
    copy.children = [...copy.children, copy.children[0] as SkillNode];
    assert.equal(parseSkillTree(copy), null);
  });

  it("rejects an unknown key on a card", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    (copy as { card: unknown }).card = { ...copy.card, extra: "no" };
    assert.equal(parseSkillTree(copy), null);
  });

  it("rejects an unknown key on a block", () => {
    assert.equal(parseSkillTree(withSections([{ type: "flow", extra: true }])), null);
  });

  it("rejects a card title over 160 characters", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    const title = `${"a".repeat(159)}😀`;
    assert.equal(title.length, 161);
    (copy as { card: unknown }).card = { title };
    assert.equal(parseSkillTree(copy), null);
  });

  it("rejects an optional card line over 400 characters", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    const sub = `${"a".repeat(399)}😀`;
    assert.equal(sub.length, 401);
    (copy as { card: unknown }).card = { title: "Overview", sub };
    assert.equal(parseSkillTree(copy), null);
  });

  it("rejects a node whose map card is invalid", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    (copy as { map: unknown }).map = { title: "" };
    assert.equal(parseSkillTree(copy), null);
  });

  it("rejects a note with empty text", () => {
    assert.equal(parseSkillTree(withSections([{ type: "note", strong: "Note", text: "" }])), null);
  });

  it("rejects a bad width", () => {
    assert.equal(parseSkillTree(withSections([{ type: "chips", title: "Focus", chips: [], width: "wide" }])), null);
  });

  it("rejects a bad cards layout", () => {
    assert.equal(parseSkillTree(withSections([{ type: "cards", layout: "row" }])), null);
  });

  it("rejects a cards id that is not a slug", () => {
    assert.equal(parseSkillTree(withSections([{ type: "cards", layout: "stack", ids: ["Not-A-Slug"] }])), null);
  });

  it("rejects an unknown block type", () => {
    assert.equal(parseSkillTree(withSections([{ type: "widget" }])), null);
  });

  it("rejects groups nested 9 deep and keeps 8 deep", () => {
    const note = { type: "note", strong: "Deep", text: "Still here" };
    assert.equal(parseSkillTree(withSections([nestedGroups(9, note)])), null);
    assert.ok(parseSkillTree(withSections([nestedGroups(8, note)])));
    assert.ok(parseSkillTree(withSections([nestedGroups(8, { type: "group", sections: [] })])));
  });

  it("drops blank optional card and chip fields", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    (copy as { card: unknown }).card = { title: "Overview", sub: "", foot: null, accent: null, label: "" };
    const parsed = parseSkillTree(
      withSections(
        [
          { type: "chips", title: "Focus", chips: [{ label: "One", hot: null }, { label: "Two", hot: false }], sub: "" },
          { type: "panel", title: "List", items: [] },
        ],
        copy,
      ),
    );
    assert.ok(parsed);
    assert.equal(Object.hasOwn(parsed.card, "sub"), false);
    assert.equal(Object.hasOwn(parsed.card, "foot"), false);
    assert.equal(Object.hasOwn(parsed.card, "accent"), false);
    assert.equal(Object.hasOwn(parsed.card, "label"), false);
    assert.equal(parsed.card.title, "Overview");
    const chips = findNode("dj", parsed)?.page?.sections[0];
    const panel = findNode("dj", parsed)?.page?.sections[1];
    assert.equal(chips?.type, "chips");
    if (chips?.type !== "chips") return;
    assert.equal(Object.hasOwn(chips, "sub"), false);
    assert.equal(Object.hasOwn(chips.chips[0] ?? {}, "hot"), false);
    assert.equal(chips.chips[0]?.label, "One");
    assert.equal(chips.chips[1]?.hot, false);
    assert.equal(panel?.type, "panel");
    if (panel?.type !== "panel") return;
    assert.deepEqual(panel.items, []);
  });

  it("keeps chips and cards key order", () => {
    const parsed = parseSkillTree(
      withSections([
        {
          width: "core",
          accent: false,
          foot: "Foot",
          sub: "Sub",
          chips: [{ hot: true, label: "Hot" }],
          title: "Chips",
          type: "chips",
        },
        {
          width: "hub",
          foot: "Open",
          count: "skill",
          group: "course",
          ids: ["intro"],
          label: "Lanes",
          layout: "grid-3",
          type: "cards",
        },
      ]),
    );
    assert.ok(parsed);
    const sections = findNode("dj", parsed)?.page?.sections;
    assert.equal(
      JSON.stringify(sections?.[0]),
      JSON.stringify({
        type: "chips",
        title: "Chips",
        chips: [{ label: "Hot", hot: true }],
        sub: "Sub",
        foot: "Foot",
        accent: false,
        width: "core",
      }),
    );
    assert.equal(
      JSON.stringify(sections?.[1]),
      JSON.stringify({
        type: "cards",
        layout: "grid-3",
        label: "Lanes",
        ids: ["intro"],
        group: "course",
        count: "skill",
        foot: "Open",
        width: "hub",
      }),
    );
  });
});

function withSections(sections: unknown, copy = structuredClone(skillTree) as SkillNode) {
  const dj = findNode("dj", copy);
  if (!dj?.page) throw new Error("dj page is missing");
  (dj.page as { sections: unknown }).sections = sections;
  return copy;
}

function nestedGroups(levels: number, innermost: unknown) {
  let block = innermost;
  for (let level = 0; level < levels; level += 1) block = { type: "group", sections: [block] };
  return block;
}

describe("skill tree edits", () => {
  it("lets a Lead edit and blocks everyone else", () => {
    for (const role of ["lead", "teacher", "admin"]) assert.equal(isLead(role), true);
    for (const role of ["instructor", "mentor", "student", null, ""]) assert.equal(isLead(role), false);
  });

  it("changes a title and shows it on the public map", () => {
    const current = findNode("community");
    assert.ok(current);
    const draft = draftFromNode(current);
    draft.cardTitle = "Gather";
    const result = applyNodePatch(skillTree, "community", draft);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    const stack = stackFromSlug(["community"], result.tree);
    assert.equal(stack?.at(-1)?.card.title, "Gather");
    assert.equal(stack?.at(-1)?.page?.title, "Community Events");
    assert.equal(findNode("dj", result.tree)?.card.title, "Introduction to Music and EDM");
    assert.ok(resolvedSkillPath(findNode("dj", result.tree) as SkillNode));
  });

  it("adds, reorders, moves, and removes nodes", () => {
    const added = addChildNode(skillTree, "community", { title: "Open Mics", slug: "", blurb: "A night together." });
    assert.equal(added.ok, true);
    if (!added.ok) return;
    assert.equal(added.focusId, "open-mics");
    const stack = stackFromSlug(["community", "open-mics"], added.tree);
    assert.ok(stack);
    assert.equal(skillTreeHref(stack), "/skill-tree/community/open-mics");
    assert.deepEqual(unlinkedChildren(findNode("community", added.tree) as SkillNode).map((node) => node.id), ["open-mics"]);
    assert.ok(resolvedSkillPath(findNode("dj", added.tree) as SkillNode));

    const duplicate = addChildNode(skillTree, skillTree.id, { title: "Other community", slug: "community", blurb: "" });
    assert.deepEqual(duplicate, { ok: false, reason: "slug" });

    const movedDown = moveNode(skillTree, "branding", "down");
    assert.equal(movedDown.ok, true);
    if (!movedDown.ok) return;
    assert.deepEqual(
      movedDown.tree.children.map((child) => child.id),
      ["community", "dj", "education", "branding"],
    );
    assert.ok(resolvedSkillPath(findNode("dj", movedDown.tree) as SkillNode));

    const reparented = reparentNode(skillTree, "branding", "community");
    assert.equal(reparented.ok, true);
    if (!reparented.ok) return;
    assert.equal(stackFromSlug(["branding"], reparented.tree), null);
    assert.equal(stackFromSlug(["community", "branding"], reparented.tree)?.at(-1)?.id, "branding");
    assert.equal(reparentNode(skillTree, "dj", "dj").ok, false);
    assert.equal(reparentNode(skillTree, skillTree.id, "community").ok, false);

    const removed = removeNode(skillTree, "track-finisher");
    assert.equal(removed.ok, true);
    if (!removed.ok) return;
    assert.equal(stackFromSlug(["dj", "track-finisher"], removed.tree), null);
    assert.equal(stackFromSlug(["community"], removed.tree)?.at(-1)?.page?.title, "Community Events");
    assert.equal(resolvedSkillPath(findNode("dj", removed.tree) as SkillNode), null);
    assert.equal(removeNode(skillTree, skillTree.id).ok, false);
    assert.equal(findNode("education")?.page?.title, "Instructor Training");
  });

  it("keeps the introduction subtitle when its card line is not in the submitted fields", () => {
    const introduction = findNode("dj");
    assert.ok(introduction);
    const draft = draftFromFields(introduction, { cardTitle: "Introduction to Music and EDM" });
    assert.equal(draft.cardSub, "Getting comfortable with music");
    const result = applyNodePatch(skillTree, "dj", draft);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(findNode("dj", result.tree)?.card.sub, "Getting comfortable with music");
    assert.equal(findNode("community", result.tree)?.page?.title, "Community Events");
    assert.ok(resolvedSkillPath(findNode("dj", result.tree) as SkillNode));
  });

  it("keeps the built-in map when a bad save is refused", () => {
    const current = findNode("mashup");
    assert.ok(current);
    const draft = draftFromNode(current);
    draft.slug = "";
    assert.equal(applyNodePatch(skillTree, "mashup", draft).ok, false);
    assert.equal(builtinSkillTree().id, "overview");
    assert.equal(stackFromSlug(["mashup"])?.[1]?.id, "mashup");
    assert.equal(builtinSkillTree().card.title, "JSTDRMN Academy");
    assert.equal(findNode("dj", builtinSkillTree())?.card.sub, "Getting comfortable with music");
  });
});
