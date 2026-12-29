import assert from "node:assert/strict";
import { realpathSync } from "node:fs";
import { mkdir, realpath, symlink } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import { optionOwnerOf } from "../../extensions/pi-claude-marketplace/persistence/option-owner.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import type { MarketplaceOrigin } from "../../extensions/pi-claude-marketplace/persistence/option-owner.ts";

/** The record of the marketplace `fixtures` that stands in the folder `root`. */
function folderRecord(root: string): MarketplaceOrigin {
  return {
    name: "fixtures",
    source: root,
    marketplaceRoot: root,
    manifestPath: path.join(root, ".claude-plugin", "marketplace.json"),
  };
}

describe("optionOwnerOf", () => {
  test("D-PO-06: gives a folder, a link to it, a folder below a linked parent, and its standard manifest file one key", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "option-owner-place-");
    const base = await realpath(cwd);
    const root = path.join(base, "marketplaces", "fixtures");
    await mkdir(root, { recursive: true });
    await symlink(root, path.join(base, "linked-folder"));
    await symlink(path.join(base, "marketplaces"), path.join(base, "linked-parent"));
    const records: readonly MarketplaceOrigin[] = [
      folderRecord(root),
      folderRecord(path.join(base, "linked-folder")),
      folderRecord(path.join(base, "linked-parent", "fixtures")),
      { ...folderRecord(root), source: path.join(root, ".claude-plugin", "marketplace.json") },
    ];

    // act
    const keys = records.map((record) => optionOwnerOf("demo", record).key);

    // assert
    assert.deepStrictEqual(
      keys,
      records.map(() => `demo@${base}/marketplaces/fixtures`),
    );
  });

  test("D-PO-06: gives a second catalog file of one folder a key of its own", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "option-owner-second-");
    const root = await realpath(cwd);
    const manifestPath = path.join(root, "second.json");

    // act
    const { key } = optionOwnerOf("demo", {
      ...folderRecord(root),
      source: manifestPath,
      manifestPath,
    });

    // assert
    assert.strictEqual(key, `demo@${root}/second.json`);
  });

  test("D-PO-06: keeps the key of a folder below a linked parent while the folder is gone", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "option-owner-gone-");
    const base = await realpath(cwd);
    await mkdir(path.join(base, "marketplaces"));
    await symlink(path.join(base, "marketplaces"), path.join(base, "linked-parent"));

    // act
    const { key } = optionOwnerOf(
      "demo",
      folderRecord(path.join(base, "linked-parent", "team", "fixtures")),
    );

    // assert
    assert.strictEqual(key, `demo@${base}/marketplaces/team/fixtures`);
  });

  test("D-PO-06: keeps the path as the record holds it while no part of it can be read", (t) => {
    // arrange
    t.mock.method(realpathSync, "native", () => {
      throw new Error("the drive is not there");
    });

    // act
    const { key } = optionOwnerOf("demo", folderRecord("/marketplaces/fixtures"));

    // assert
    assert.strictEqual(key, "demo@/marketplaces/fixtures");
  });

  test("D-PO-06: gives the name for a text, the key, and the marketplace name of a plugin whose name holds @", () => {
    // act
    const owner = optionOwnerOf("demo@next", {
      name: "tools",
      source: { kind: "github", raw: "Acme/Tools", owner: "Acme", repo: "Tools" },
      marketplaceRoot: "/clones/tools",
      manifestPath: "/clones/tools/.claude-plugin/marketplace.json",
    });

    // assert
    assert.deepStrictEqual(owner, {
      id: "demo@next@tools",
      key: "demo@next@github.com/acme/tools",
      marketplace: "tools",
    });
  });

  test("D-PO-06: gives two records with one name and two sources two keys and one id", () => {
    // arrange
    const records = ["https://gitlab.com/acme/tools", "https://gitlab.com/other/tools"].map(
      (source) => ({ ...folderRecord("/clones/fixtures"), source }),
    );

    // act
    const owners = records.map((record) => optionOwnerOf("demo", record));

    // assert
    assert.deepStrictEqual(owners, [
      {
        id: "demo@fixtures",
        key: "demo@https://gitlab.com/acme/tools",
        marketplace: "fixtures",
      },
      {
        id: "demo@fixtures",
        key: "demo@https://gitlab.com/other/tools",
        marketplace: "fixtures",
      },
    ]);
  });
});
