import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  acceptsBlobFilter,
  isCommitIdRef,
} from "../../extensions/pi-claude-marketplace/domain/commit-pin.ts";

describe("isCommitIdRef", () => {
  for (const { ref, commitId } of [
    { ref: "0123456789abcdef0123456789abcdef01234567", commitId: true },
    { ref: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef", commitId: true },
    { ref: "0123456789ABCDEF0123456789abcdef01234567", commitId: false },
    { ref: "0123456789abcdef0123456789abcdef0123456", commitId: false },
    { ref: "0123456789abcdef0123456789abcdef012345678", commitId: false },
    { ref: "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcde", commitId: false },
    { ref: "g123456789abcdef0123456789abcdef01234567", commitId: false },
    { ref: "main", commitId: false },
    { ref: "", commitId: false },
  ]) {
    test(`reads ${JSON.stringify(ref)} as a commit id: ${commitId}`, () => {
      // arrange
      const expectedCommitId = commitId;

      // act
      const read = isCommitIdRef(ref);

      // assert
      assert.strictEqual(read, expectedCommitId);
    });
  }
});

describe("acceptsBlobFilter", () => {
  for (const { url, platform, filtered } of [
    { url: "https://git.example/acme/tools.git", platform: "linux", filtered: true },
    { url: "ssh://git@git.example/acme/tools.git", platform: "linux", filtered: true },
    { url: "git+ssh://git@git.example/acme/tools.git", platform: "linux", filtered: true },
    { url: "ssh+git://git@git.example/acme/tools.git", platform: "linux", filtered: true },
    { url: "git@git.example:acme/tools.git", platform: "linux", filtered: true },
    { url: "C:/repos/tools", platform: "linux", filtered: true },
    { url: "http://git.example/acme/tools.git", platform: "linux", filtered: false },
    { url: "HTTPS://git.example/acme/tools.git", platform: "linux", filtered: false },
    { url: "file:///repos/tools", platform: "linux", filtered: false },
    { url: "git://git.example/acme/tools.git", platform: "linux", filtered: false },
    { url: "/repos/tools", platform: "linux", filtered: false },
    { url: "repos/tools", platform: "linux", filtered: false },
    { url: "./repos/a:b", platform: "linux", filtered: false },
    { url: "C:/repos/tools", platform: "win32", filtered: false },
    { url: "C:\\repos\\tools", platform: "win32", filtered: false },
    { url: "git@git.example:acme/tools.git", platform: "win32", filtered: true },
    { url: "ext::ssh -i key git.example %S tools", platform: "linux", filtered: false },
    { url: "https::git.example/acme/tools.git", platform: "linux", filtered: true },
  ] satisfies ReadonlyArray<{ url: string; platform: NodeJS.Platform; filtered: boolean }>) {
    test(`filters blobs for ${url} on ${platform}: ${filtered}`, () => {
      // arrange
      const expectedFiltered = filtered;

      // act
      const accepts = acceptsBlobFilter(url, platform);

      // assert
      assert.strictEqual(accepts, expectedFiltered);
    });
  }

  test("reads the platform Node runs on when none is given", () => {
    // arrange
    const url = "C:/repos/tools";
    const expectedFiltered = process.platform !== "win32";

    // act
    const accepts = acceptsBlobFilter(url);

    // assert
    assert.strictEqual(accepts, expectedFiltered);
  });
});
