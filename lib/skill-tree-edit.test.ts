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
  skillTreeErrorCopy,
  skillTreeSavedCopy,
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

  for (const { name, edit } of documentRejections()) {
    it(name, () => {
      const copy = structuredClone(skillTree) as SkillNode;
      edit(copy);
      assert.equal(parseSkillTree(copy), null);
    });
  }

  it("rejects a crumb over 120 UTF-16 units", () => {
    const crumb = `${"a".repeat(119)}😀`;
    assert.equal(crumb.length, 121);
    assert.equal([...crumb].length, 120);
    const copy = structuredClone(skillTree) as SkillNode;
    mustNode(copy, "dj").crumb = crumb;
    assert.equal(parseSkillTree(copy), null);
  });

  it("rejects a hint over 240 UTF-16 units", () => {
    const hint = `${"a".repeat(239)}😀`;
    assert.equal(hint.length, 241);
    assert.equal([...hint].length, 240);
    const copy = structuredClone(skillTree) as SkillNode;
    mustNode(copy, "overview").hint = hint;
    assert.equal(parseSkillTree(copy), null);
  });

  it("rejects a page title over 160 UTF-16 units", () => {
    const title = `${"a".repeat(159)}😀`;
    assert.equal(title.length, 161);
    assert.equal([...title].length, 160);
    const copy = structuredClone(skillTree) as SkillNode;
    const page = mustNode(copy, "dj").page;
    if (!page) throw new Error("dj page missing");
    page.title = title;
    assert.equal(parseSkillTree(copy), null);
  });

  it("rejects an eyebrow over 80 UTF-16 units", () => {
    const eyebrow = `${"a".repeat(79)}😀`;
    assert.equal(eyebrow.length, 81);
    assert.equal([...eyebrow].length, 80);
    const copy = structuredClone(skillTree) as SkillNode;
    const page = mustNode(copy, "dj").page;
    if (!page) throw new Error("dj page missing");
    page.eyebrow = eyebrow;
    assert.equal(parseSkillTree(copy), null);
  });

  it("rejects a panel item over 200 UTF-16 units", () => {
    const item = `${"a".repeat(199)}😀`;
    assert.equal(item.length, 201);
    assert.equal([...item].length, 200);
    assert.equal(parseSkillTree(withSections([{ type: "panel", title: "List", items: [item] }])), null);
  });

  it("keeps curriculum null and omits a missing curriculum", () => {
    const parsed = parseSkillTree(skillTree);
    assert.ok(parsed);
    const bootcamp = findNode("dj-bootcamp", parsed);
    assert.ok(bootcamp);
    assert.equal(bootcamp.curriculum, null);
    assert.equal(Object.hasOwn(parsed, "curriculum"), false);
    const dj = findNode("dj", parsed);
    assert.ok(dj);
    assert.equal(Object.hasOwn(dj, "curriculum"), false);
  });

  it("accepts a crumb of 120 characters", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    mustNode(copy, "dj").crumb = "a".repeat(120);
    assert.ok(parseSkillTree(copy));
  });

  it("rejects a slug part with trailing junk", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    mustNode(copy, "community").slug = ["ok!"];
    assert.equal(parseSkillTree(copy), null);
  });

  it("drops a blank node hint", () => {
    for (const hint of ["", null]) {
      const copy = structuredClone(skillTree) as SkillNode;
      (mustNode(copy, "overview") as { hint: unknown }).hint = hint;
      const parsed = parseSkillTree(copy);
      assert.ok(parsed);
      assert.equal(Object.hasOwn(parsed, "hint"), false);
    }
  });

  it("drops a blank node group", () => {
    for (const group of ["", null]) {
      const copy = structuredClone(skillTree) as SkillNode;
      (mustNode(copy, "dj") as { group: unknown }).group = group;
      withSections([{ type: "cards", layout: "stack", group }], copy);
      const parsed = parseSkillTree(copy);
      assert.ok(parsed);
      const dj = findNode("dj", parsed);
      assert.ok(dj);
      assert.equal(Object.hasOwn(dj, "group"), false);
      const cards = dj.page?.sections[0];
      assert.equal(cards?.type, "cards");
      if (cards?.type !== "cards") throw new Error("cards block missing");
      assert.equal(Object.hasOwn(cards, "group"), false);
    }
  });

  it("drops a blank eyebrow and blurb", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    const page = mustNode(copy, "dj").page as { eyebrow?: unknown; blurb?: unknown; title: string };
    page.eyebrow = "";
    page.blurb = null;
    const parsed = parseSkillTree(copy);
    assert.ok(parsed);
    const parsedPage = findNode("dj", parsed)?.page;
    assert.ok(parsedPage);
    assert.equal(Object.hasOwn(parsedPage, "eyebrow"), false);
    assert.equal(Object.hasOwn(parsedPage, "blurb"), false);
    assert.equal(parsedPage.title, "Introduction to Music and EDM");
  });

  it("drops a blank map flow hang", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    (mustNode(copy, "dj") as { mapFlow: unknown }).mapFlow = { hang: "", right: "b", left: "a" };
    const parsed = parseSkillTree(copy);
    assert.ok(parsed);
    assert.equal(JSON.stringify(findNode("dj", parsed)?.mapFlow), JSON.stringify({ left: "a", right: "b" }));
  });

  it("keeps node, page, path, and map flow key order", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    const dj = mustNode(copy, "dj");
    dj.children = dj.children.map((child) => (child.id === "track-finisher" ? (scrambledNode as SkillNode) : child));
    const parsed = parseSkillTree(copy);
    assert.ok(parsed);
    assert.equal(JSON.stringify(findNode("track-finisher", parsed)), JSON.stringify(orderedNode));
  });

  it("accepts a 12-level document and rejects 13", () => {
    assert.ok(parseSkillTree(deepDocument(12)));
    assert.equal(parseSkillTree(deepDocument(13)), null);
  });

  it("returns null for a 2000-level document", () => {
    let parsed: SkillNode | null = null;
    assert.doesNotThrow(() => {
      parsed = parseSkillTree(deepDocument(2000));
    });
    assert.equal(parsed, null);
  });

  it("parses the built-in map from a JSON string", () => {
    const parsed = parseSkillTree(JSON.stringify(skillTree));
    assert.ok(parsed);
    assert.equal(JSON.stringify(parsed), JSON.stringify(parseSkillTree(skillTree)));
  });

  it("accepts a cards layout and count that are allowed", () => {
    const parsed = parseSkillTree(withSections([{ type: "cards", layout: "grid", count: "topic" }]));
    assert.ok(parsed);
    const cards = findNode("dj", parsed)?.page?.sections[0];
    assert.equal(cards?.type, "cards");
    if (cards?.type !== "cards") return;
    assert.equal(cards.layout, "grid");
    assert.equal(cards.count, "topic");
  });

  it("rejects two siblings that share a slug", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    const right = leaf("right-node");
    right.slug = ["left-node"];
    copy.children = [leaf("left-node"), right];
    assert.equal(parseSkillTree(copy), null);
  });

  it("rejects two nodes that share an id", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    const right = leaf("other-slug");
    right.id = "same-id";
    copy.children = [leaf("same-id"), right];
    assert.equal(parseSkillTree(copy), null);
  });

  it("rejects an overview shortcut that matches another path", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    const right = leaf("two");
    right.fromOverview = ["one"];
    copy.children = [leaf("one"), right];
    assert.equal(parseSkillTree(copy), null);
  });

  it("rejects a shortcut that is a prefix of a path", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    const left = leaf("one");
    left.slug = ["one", "more"];
    const right = leaf("two");
    right.fromOverview = ["one"];
    copy.children = [left, right];
    assert.equal(parseSkillTree(copy), null);
  });

  it("accepts two different overview shortcuts", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    const left = leaf("one");
    const right = leaf("two");
    left.fromOverview = ["alpha"];
    right.fromOverview = ["beta"];
    copy.children = [left, right];
    assert.ok(parseSkillTree(copy));
  });

  it("rejects a deep branch even when another branch is short", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    let deep = leaf("d0");
    for (let level = 1; level < 12; level += 1) {
      const parent = leaf(`d${level}`);
      parent.children = [deep];
      deep = parent;
    }
    copy.children = [leaf("short"), deep];
    assert.equal(parseSkillTree(copy), null);
  });

  it("rejects two overview shortcuts that match", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    const left = leaf("one");
    const right = leaf("two");
    left.fromOverview = ["shared"];
    right.fromOverview = ["shared"];
    copy.children = [left, right];
    assert.equal(parseSkillTree(copy), null);
  });

  it("accepts a tree of 400 nodes", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    copy.children = Array.from({ length: 50 }, (_, index) => {
      const child = leaf(`b-${index}`);
      const kids = index === 0 ? 6 : 7;
      child.children = Array.from({ length: kids }, (_, childIndex) => leaf(`b-${index}-${childIndex}`));
      return child;
    });
    assert.ok(parseSkillTree(copy));
  });

  it("rejects a tree with 401 nodes", () => {
    const copy = structuredClone(skillTree) as SkillNode;
    copy.children = Array.from({ length: 50 }, (_, index) => {
      const child = leaf(`branch-${index}`);
      child.children = Array.from({ length: 7 }, (_, childIndex) => leaf(`branch-${index}-${childIndex}`));
      return child;
    });
    assert.equal(parseSkillTree(copy), null);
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

function mustNode(copy: SkillNode, id: string) {
  const node = findNode(id, copy);
  if (!node) throw new Error(`${id} missing`);
  return node;
}

function leaf(id: string): SkillNode {
  return { id, slug: [id], crumb: id, card: { title: id }, children: [] };
}

function deepDocument(levels: number) {
  let node = leaf("n0");
  for (let level = 1; level < levels - 1; level += 1) {
    const parent = leaf(`n${level}`);
    parent.children = [node];
    node = parent;
  }
  const copy = structuredClone(skillTree) as SkillNode;
  copy.children = [node];
  return copy;
}

function documentRejections(): { name: string; edit: (copy: SkillNode) => void }[] {
  return [
    { name: "rejects an unknown key on a node", edit: (copy) => { (mustNode(copy, "dj") as { extra?: boolean }).extra = true; } },
    { name: "rejects a non-slug id", edit: (copy) => { mustNode(copy, "community").id = "Community"; } },
    { name: "rejects an id over 64 characters", edit: (copy) => { mustNode(copy, "community").id = "a".repeat(65); } },
    { name: "rejects a root id other than the built-in id", edit: (copy) => { copy.id = "home"; } },
    { name: "rejects a root with a non-empty slug", edit: (copy) => { copy.slug = ["overview"]; } },
    { name: "rejects a child with an empty slug", edit: (copy) => { mustNode(copy, "community").slug = []; } },
    { name: "rejects a slug with 5 parts", edit: (copy) => { mustNode(copy, "community").slug = ["a", "b", "c", "d", "e"]; } },
    { name: "rejects a slug part over 48 characters", edit: (copy) => { mustNode(copy, "community").slug = ["a".repeat(49)]; } },
    { name: "rejects a slug part that is not a slug", edit: (copy) => { mustNode(copy, "community").slug = ["Not-A-Slug"]; } },
    {
      name: "rejects an empty fromOverview",
      edit: (copy) => {
        copy.children = [];
        copy.fromOverview = [];
      },
    },
    { name: "rejects an empty crumb", edit: (copy) => { mustNode(copy, "dj").crumb = ""; } },
    { name: "rejects a group over 40 characters", edit: (copy) => { mustNode(copy, "dj").group = "a".repeat(41); } },
    {
      name: "rejects a curriculum that is not null",
      edit: (copy) => {
        (mustNode(copy, "dj") as { curriculum: unknown }).curriculum = "x";
      },
    },
    {
      name: "rejects an explicit undefined curriculum",
      edit: (copy) => {
        (mustNode(copy, "dj") as { curriculum: unknown }).curriculum = undefined;
      },
    },
    {
      name: "rejects a node with 51 children",
      edit: (copy) => {
        copy.children = Array.from({ length: 51 }, (_, index) => leaf(`kid-${index}`));
      },
    },
    {
      name: "rejects an unknown key on a page",
      edit: (copy) => {
        (mustNode(copy, "dj").page as { extra?: boolean }).extra = true;
      },
    },
    {
      name: "rejects an empty page title",
      edit: (copy) => {
        const page = mustNode(copy, "dj").page;
        if (!page) throw new Error("dj page missing");
        page.title = "";
      },
    },
    {
      name: "rejects a blurb over 600 characters",
      edit: (copy) => {
        const page = mustNode(copy, "dj").page;
        if (!page) throw new Error("dj page missing");
        page.blurb = "a".repeat(601);
      },
    },
    {
      name: "rejects a page with 21 sections",
      edit: (copy) => {
        withSections(Array.from({ length: 21 }, () => ({ type: "note", strong: "Note", text: "Body" })), copy);
      },
    },
    {
      name: "rejects an unknown key on a path",
      edit: (copy) => {
        (mustNode(copy, "dj").path as { extra?: boolean }).extra = true;
      },
    },
    {
      name: "rejects an unknown key on a path edge",
      edit: (copy) => {
        const edge = mustNode(copy, "dj").path?.edges[0];
        if (!edge) throw new Error("edge missing");
        (edge as { extra?: boolean }).extra = true;
      },
    },
    {
      name: "rejects an empty path left",
      edit: (copy) => {
        const path = mustNode(copy, "dj").path;
        if (!path) throw new Error("path missing");
        path.left = [];
      },
    },
    {
      name: "rejects an empty path right",
      edit: (copy) => {
        const path = mustNode(copy, "dj").path;
        if (!path) throw new Error("path missing");
        path.right = [];
      },
    },
    {
      name: "rejects a path left with 13 ids",
      edit: (copy) => {
        const path = mustNode(copy, "dj").path;
        if (!path) throw new Error("path missing");
        path.left = Array.from({ length: 13 }, (_, index) => `lane-${index}`);
      },
    },
    {
      name: "rejects a path right with 13 ids",
      edit: (copy) => {
        const path = mustNode(copy, "dj").path;
        if (!path) throw new Error("path missing");
        path.right = Array.from({ length: 13 }, (_, index) => `lane-${index}`);
      },
    },
    {
      name: "rejects a path id that is not a slug",
      edit: (copy) => {
        const path = mustNode(copy, "dj").path;
        if (!path) throw new Error("path missing");
        path.left = ["Not-A-Slug", "intermediate-dj", "dj-retreat"];
      },
    },
    {
      name: "rejects a path right id that is not a slug",
      edit: (copy) => {
        const path = mustNode(copy, "dj").path;
        if (!path) throw new Error("path missing");
        path.right = ["Not-A-Slug", "intro-production", "intermediate-production", "track-finisher"];
      },
    },
    {
      name: "rejects a path with 25 edges",
      edit: (copy) => {
        const path = mustNode(copy, "dj").path;
        if (!path) throw new Error("path missing");
        path.edges = Array.from({ length: 25 }, () => ({ from: "dj", to: "mashup", kind: "down" as const }));
      },
    },
    {
      name: "rejects a path edge from that is not a slug",
      edit: (copy) => {
        const edge = mustNode(copy, "dj").path?.edges[0];
        if (!edge) throw new Error("edge missing");
        edge.from = "Not-A-Slug";
      },
    },
    {
      name: "rejects a path edge to that is not a slug",
      edit: (copy) => {
        const edge = mustNode(copy, "dj").path?.edges[0];
        if (!edge) throw new Error("edge missing");
        edge.to = "Not-A-Slug";
      },
    },
    {
      name: "rejects a bad path edge kind",
      edit: (copy) => {
        const edge = mustNode(copy, "dj").path?.edges[0];
        if (!edge) throw new Error("edge missing");
        (edge as { kind: string }).kind = "side";
      },
    },
    {
      name: "rejects an unknown key on a map flow",
      edit: (copy) => {
        (mustNode(copy, "dj") as { mapFlow: unknown }).mapFlow = { left: "a", right: "b", extra: true };
      },
    },
    {
      name: "rejects a map flow with no left",
      edit: (copy) => {
        (mustNode(copy, "dj") as { mapFlow: unknown }).mapFlow = { right: "b" };
      },
    },
    {
      name: "rejects a map flow left that is not a slug",
      edit: (copy) => {
        (mustNode(copy, "dj") as { mapFlow: unknown }).mapFlow = { left: "Left", right: "b" };
      },
    },
    {
      name: "rejects a map flow with no right",
      edit: (copy) => {
        (mustNode(copy, "dj") as { mapFlow: unknown }).mapFlow = { left: "a" };
      },
    },
    {
      name: "rejects a map flow right that is not a slug",
      edit: (copy) => {
        (mustNode(copy, "dj") as { mapFlow: unknown }).mapFlow = { left: "a", right: "Right" };
      },
    },
    {
      name: "rejects a map flow hang that is not a slug",
      edit: (copy) => {
        (mustNode(copy, "dj") as { mapFlow: unknown }).mapFlow = { left: "a", right: "b", hang: "Not-A-Slug" };
      },
    },
    { name: "rejects an empty panel item", edit: (copy) => { withSections([{ type: "panel", title: "List", items: [""] }], copy); } },
    {
      name: "rejects a panel with 41 items",
      edit: (copy) => {
        withSections([{ type: "panel", title: "List", items: Array.from({ length: 41 }, (_, index) => `item-${index}`) }], copy);
      },
    },
    {
      name: "rejects an unknown key on a note",
      edit: (copy) => {
        withSections([{ type: "note", strong: "Note", text: "Body", extra: true }], copy);
      },
    },
    {
      name: "rejects an unknown key on a panel",
      edit: (copy) => {
        withSections([{ type: "panel", title: "List", extra: true }], copy);
      },
    },
    {
      name: "rejects an unknown key on a chip",
      edit: (copy) => {
        withSections([{ type: "chips", title: "Focus", chips: [{ label: "One", extra: true }] }], copy);
      },
    },
    {
      name: "rejects a group with 21 sections",
      edit: (copy) => {
        withSections(
          [{ type: "group", sections: Array.from({ length: 21 }, () => ({ type: "note", strong: "Note", text: "Body" })) }],
          copy,
        );
      },
    },
    {
      name: "rejects a chips block with 41 chips",
      edit: (copy) => {
        withSections(
          [{ type: "chips", title: "Focus", chips: Array.from({ length: 41 }, (_, index) => ({ label: `chip-${index}` })) }],
          copy,
        );
      },
    },
    {
      name: "rejects a cards count that is not skill or topic",
      edit: (copy) => {
        withSections([{ type: "cards", layout: "stack", count: "lesson" }], copy);
      },
    },
  ];
}

const scrambledNode = {
  page: { blurb: "A short blurb", eyebrow: "Eye", sections: [{ type: "flow" }], title: "Page title" },
  hint: "A hint",
  curriculum: null,
  path: { edges: [{ kind: "across", to: "right-node", from: "left-node" }], right: ["right-node"], left: ["left-node"] },
  mapFlow: { hang: "hang-node", right: "right-node", left: "left-node" },
  map: { label: "Map label", title: "Map title" },
  group: "course",
  fromOverview: ["shortcut"],
  children: [],
  card: { title: "Card title" },
  crumb: "Crumb",
  slug: ["track-finisher"],
  id: "track-finisher",
};

const orderedNode = {
  id: "track-finisher",
  slug: ["track-finisher"],
  crumb: "Crumb",
  card: { title: "Card title" },
  children: [],
  fromOverview: ["shortcut"],
  group: "course",
  map: { title: "Map title", label: "Map label" },
  mapFlow: { left: "left-node", right: "right-node", hang: "hang-node" },
  path: { left: ["left-node"], right: ["right-node"], edges: [{ from: "left-node", to: "right-node", kind: "across" }] },
  curriculum: null,
  hint: "A hint",
  page: { title: "Page title", sections: [{ type: "flow" }], eyebrow: "Eye", blurb: "A short blurb" },
};

describe("skill tree edits", () => {
  it("keeps the saved and error sentences", () => {
    assert.deepEqual(skillTreeSavedCopy, {
      saved: "Saved. The public Skill Tree shows this now.",
      order: "Order saved. The public Skill Tree shows this now.",
      moved: "Moved. The public Skill Tree shows this now.",
      added: "Added. The public Skill Tree shows this now.",
      removed: "Removed. The public Skill Tree shows this now.",
    });
    assert.deepEqual(skillTreeErrorCopy, {
      title: "Add a title.",
      crumb: "Add the short name in the path.",
      slug: "Use a lowercase slug. A sibling already has this one.",
      shortcut: "That overview shortcut is already used.",
      root: "The overview stays where it is.",
      cycle: "A node cannot move under itself.",
      missing: "That node is not in the tree.",
      invalid: "That change did not save.",
      forbidden: "Only a Lead can edit the skill tree.",
    });
  });

  it("turns a bare node into an empty draft", () => {
    assert.deepEqual(draftFromNode(leaf("plain")), {
      cardTitle: "plain",
      crumb: "plain",
      pageTitle: "",
      cardSub: "",
      mapSub: "",
      blurb: "",
      hint: "",
      slug: "plain",
      shortcut: "",
    });
  });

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
