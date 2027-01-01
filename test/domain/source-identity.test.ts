import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, test } from "node:test";

import { sourceIdentityOf } from "../../extensions/pi-claude-marketplace/domain/source-identity.ts";
import { parsePluginSource } from "../../extensions/pi-claude-marketplace/domain/source.ts";

import type { ParsedSource } from "../../extensions/pi-claude-marketplace/domain/source.ts";

const PLACE = "/home/me/marketplaces/fixtures";

/** The first 32 hex digits of the SHA-256 of `text`, which the identity shows for it. */
function shown(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 32);
}

describe("sourceIdentityOf", () => {
  for (const address of [
    "acme/tools",
    "https://github.com/Acme/Tools.git",
    "git@github.com:acme/tools.git",
    "ssh://git@github.com/acme/tools",
  ]) {
    test(`D-PO-06: gives one identity to the GitHub spelling ${address}`, () => {
      // act
      const identity = sourceIdentityOf(parsePluginSource(address), "");

      // assert
      assert.strictEqual(identity, "github.com/acme/tools");
    });
  }

  for (const { owner, addresses } of [
    {
      owner: "acme_corp",
      addresses: [
        "acme_corp/tools",
        "Acme_Corp/Tools",
        "acme_corp/tools.git",
        "acme_corp/tools@main",
        "https://github.com/Acme_corp/Tools.git",
        "https://github.com/acme_corp/tools",
        "https://www.GitHub.com/acme_corp/tools/",
        "http://github.com/acme_corp/tools.git",
        "git@github.com:acme_corp/tools.git",
        "git@GitHub.com:Acme_corp/Tools",
        "ssh://git@github.com/acme_corp/tools.git",
        "ssh://git@GitHub.com/ACME_corp/tools",
        "git+ssh://git@github.com/acme_corp/tools",
        "ssh+git://git@github.com/acme_corp/tools.git",
      ],
    },
    {
      owner: "acme-",
      addresses: [
        "Acme-/tools.git",
        "https://github.com/acme-/Tools",
        "git@github.com:acme-/tools.git",
        "ssh://git@github.com/acme-/tools",
      ],
    },
  ]) {
    for (const address of addresses) {
      test(`D-PO5-07: gives one identity to the spelling ${address} of a repository of ${owner}`, () => {
        // act
        const identity = sourceIdentityOf(parsePluginSource(address), "");

        // assert
        assert.strictEqual(identity, `github.com/${owner}/tools`);
      });
    }
  }

  test("D-PO-06: gives two refs of one repository one identity", () => {
    // act
    const identities = ["acme/tools@main", "acme/tools@v2"].map((address) =>
      sourceIdentityOf(parsePluginSource(address), ""),
    );

    // assert
    assert.deepStrictEqual(identities, ["github.com/acme/tools", "github.com/acme/tools"]);
  });

  test("D-PO-06: keeps the letters of a github source whose names do not fold", () => {
    // arrange
    const source: ParsedSource = {
      kind: "github",
      raw: "Acme/My tools",
      owner: "Acme",
      repo: "My tools",
    };

    // act
    const identity = sourceIdentityOf(source, "");

    // assert
    assert.strictEqual(identity, "github.com/Acme/My tools");
  });

  test("D-PO-06: gives a path source its place, whatever its text says", () => {
    // act
    const identity = sourceIdentityOf(parsePluginSource("./fixtures"), PLACE);

    // assert
    assert.strictEqual(identity, PLACE);
  });

  for (const { label, url, identity } of [
    {
      label: "an https address",
      url: "https://gitlab.com/acme/tools",
      identity: "https://gitlab.com/acme/tools",
    },
    {
      label: "an http address of the same repository",
      url: "http://gitlab.com/acme/tools",
      identity: "http://gitlab.com/acme/tools",
    },
    {
      label: "an scp address",
      url: "git@gitlab.com:acme/tools",
      identity: "gitlab.com:acme/tools",
    },
    {
      label: "an ssh address of the same repository",
      url: "ssh://git@gitlab.com/acme/tools",
      identity: "ssh://gitlab.com/acme/tools",
    },
    {
      label: "an ssh address without a login, which stands for git",
      url: "ssh://gitlab.com/acme/tools",
      identity: "ssh://gitlab.com/acme/tools",
    },
    {
      label: "an https host in capital letters",
      url: "https://GitLab.COM/Acme/Tools",
      identity: "https://gitlab.com/Acme/Tools",
    },
    {
      label: "an ssh host in capital letters",
      url: "ssh://git@GitLab.COM/Acme/Tools",
      identity: "ssh://gitlab.com/Acme/Tools",
    },
    {
      label: "an scp host in capital letters",
      url: "git@GitLab.COM:Acme/Tools",
      identity: "gitlab.com:Acme/Tools",
    },
    {
      label: "the default port",
      url: "https://gitlab.com:443/acme/tools",
      identity: "https://gitlab.com/acme/tools",
    },
    {
      label: "another port",
      url: "https://gitlab.com:8443/acme/tools",
      identity: "https://gitlab.com:8443/acme/tools",
    },
    {
      label: "an IPv6 host with a port",
      url: "ssh://git@[2001:DB8::1]:2222/acme/tools",
      identity: "ssh://[2001:db8::1]:2222/acme/tools",
    },
    {
      label: "an scp address with an IPv6 host",
      url: "git@[2001:DB8::1]:acme/tools",
      identity: "[2001:db8::1]:acme/tools",
    },
    {
      label: "an https path with %40",
      url: "https://gitlab.com/acme/tools%40v2",
      identity: "https://gitlab.com/acme/tools%40v2",
    },
    {
      label: "an https path with @",
      url: "https://gitlab.com/acme/tools@v2",
      identity: "https://gitlab.com/acme/tools@v2",
    },
    {
      label: "an https path with a letter outside ASCII",
      url: "https://gitlab.com/acme/t\u00f6ols",
      identity: "https://gitlab.com/acme/t%C3%B6ols",
    },
    {
      label: "an scp path with %40",
      url: "git@gitlab.com:acme/tools%40v2",
      identity: "gitlab.com:acme/tools%2540v2",
    },
    {
      label: "an scp path with @",
      url: "git@gitlab.com:acme/tools@v2",
      identity: "gitlab.com:acme/tools%40v2",
    },
    {
      label: "an scp path with a letter outside ASCII",
      url: "git@gitlab.com:acme/t\u00f6ols",
      identity: "gitlab.com:acme/t\u00f6ols",
    },
    {
      label: "an https address with user information",
      url: "https://dummy-user:dummy-password@gitlab.com/acme/tools",
      identity: "https://gitlab.com/acme/tools",
    },
  ]) {
    test(`D-PO-06: gives ${label} its identity`, () => {
      // act
      const identified = sourceIdentityOf({ kind: "url", raw: url, url }, "");

      // assert
      assert.strictEqual(identified, identity);
    });
  }

  for (const { label, url, readable, login, query } of [
    {
      label: "the login of an ssh address",
      url: "ssh://deploy@gitlab.com/acme/tools",
      readable: "ssh://gitlab.com/acme/tools",
      login: "deploy",
      query: "",
    },
    {
      label: "the login of an scp address",
      url: "deploy@gitlab.com:acme/tools",
      readable: "gitlab.com:acme/tools",
      login: "deploy",
      query: "",
    },
    {
      label: "the query of an https address",
      url: "https://gitlab.com/acme/tools?channel=beta",
      readable: "https://gitlab.com/acme/tools",
      login: "",
      query: "?channel=beta",
    },
    {
      label: "the query of an scp address",
      url: "git@gitlab.com:acme/tools?channel=beta",
      readable: "gitlab.com:acme/tools",
      login: "",
      query: "?channel=beta",
    },
    {
      label: "the login and the query of an ssh address",
      url: "ssh://deploy@gitlab.com/acme/tools?channel=beta",
      readable: "ssh://gitlab.com/acme/tools",
      login: "deploy",
      query: "?channel=beta",
    },
  ]) {
    test(`OPTST-04 / D-PO-06: shows only a digest of ${label}`, () => {
      // act
      const identity = sourceIdentityOf({ kind: "url", raw: url, url }, "");

      // assert
      assert.strictEqual(identity, `${readable}#${shown(JSON.stringify([login, query]))}`);
      assert.doesNotMatch(identity, /deploy|channel|beta/);
    });
  }

  test("D-PO-06: gives a hosted catalog its address with a mark that no git source has", () => {
    // arrange
    const url = "https://dummy-user:dummy-password@Example.com/catalog/marketplace.json";

    // act
    const identity = sourceIdentityOf({ kind: "hosted", raw: url, url }, "");

    // assert
    assert.strictEqual(identity, "hosted:https://example.com/catalog/marketplace.json");
  });

  for (const { address, identity } of [
    { address: "file:///srv/tools", identity: "file:///srv/tools" },
    { address: "file:///srv/tools/", identity: "file:///srv/tools" },
    { address: "file:///srv/tools.git", identity: "file:///srv/tools.git" },
    { address: "FILE:///srv/tools.git/#main", identity: "file:///srv/tools.git" },
    { address: "https://gitlab.com/acme/tools.git", identity: "https://gitlab.com/acme/tools" },
    { address: "ssh://git@gitlab.com/acme/tools.git", identity: "ssh://gitlab.com/acme/tools" },
    { address: "git@gitlab.com:acme/tools.git", identity: "gitlab.com:acme/tools" },
  ]) {
    test(`D-PO5-07: gives the git address ${address} the identity ${identity}`, () => {
      // act
      const identified = sourceIdentityOf(parsePluginSource(address), "");

      // assert
      assert.strictEqual(identified, identity);
    });
  }

  for (const source of [
    { kind: "unknown", raw: "marked text", reason: "a future kind" },
    { kind: "npm", raw: "marked text", package: "marked" },
    {
      kind: "git-subdir",
      raw: "marked text",
      url: "https://gitlab.com/acme/tools",
      path: "plugins/demo",
    },
  ] satisfies readonly ParsedSource[]) {
    test(`D-PO-06: shows only a digest of the text of a source of the kind ${source.kind}`, () => {
      // act
      const identity = sourceIdentityOf(source, "");

      // assert
      assert.strictEqual(identity, `${source.kind}:${shown("marked text")}`);
      assert.doesNotMatch(identity, /marked/);
    });
  }
});

test("custom catalog paths and embedded catalogs separate plugin options", () => {
  const github = { kind: "github", owner: "acme", repo: "tools", raw: "acme/tools" } as const;
  assert.equal(
    sourceIdentityOf({ ...github, path: "other.json" }, ""),
    "github.com/acme/tools#catalog=" + shown("other.json"),
  );
  const settings = { name: "acme", plugins: [] };
  const url = "https://settings.invalid/acme.json";
  assert.equal(
    sourceIdentityOf({ kind: "hosted", url, raw: url, settings }, ""),
    "settings:" + shown(JSON.stringify(settings)),
  );
});
