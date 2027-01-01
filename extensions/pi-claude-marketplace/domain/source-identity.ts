// domain/source-identity.ts
//
// D-PO-06: the one identity of a marketplace source. Saved option values belong
// to a plugin and the source of its marketplace, so each spelling of one source
// must give one text, and two sources must never give the same text.
//
// Only the spellings of a GitHub repository fold (`gitHubRepositoryNameOf` in
// `shared/github-base-url.ts`). For every other host, an SSH and an HTTPS address
// are two sources: a user who gets no value saves it again, and a wrong fold
// would hand the values to another plugin.
//
// OPTST-04: the identity stands in the user's file as a part of a key. It holds
// no user name and no password of a web address. An SSH login other than `git`
// and a query select what a host serves, so they count, and only a digest of
// them stands in the text. A ref and a commit id do not count.
//
// A `.git` at the end of a path does not count, except in a `file:` address: a
// disk can hold two repositories whose folders differ in it alone. The address
// of a hosted catalog has a mark in front, because one address can name both a
// catalog file and a git repository.

import { createHash } from "node:crypto";

import { GITHUB_HOST, GITHUB_ORIGIN, gitHubRepositoryNameOf } from "../shared/github-base-url.ts";

import { isScpGitAddress } from "./git-url.ts";
import { stripSlashAndFragment } from "./source.ts";

import type { ParsedSource, UrlSource } from "./source.ts";

/** The login that an SSH address without one stands for. */
const DEFAULT_SSH_LOGIN = "git";

const SSH_PROTOCOLS: ReadonlySet<string> = new Set(["ssh:", "git+ssh:", "ssh+git:"]);

const FILE_ADDRESS = /^file:/i;

/** The parts of an address that count and must not be readable in a key. */
interface HiddenParts {
  /** The SSH login, empty for an address without one. */
  readonly login: string;
  /** The query with its `?`, empty for an address without one. */
  readonly query: string;
}

/** The first 32 hex digits of the SHA-256 of `text`. */
function digestOf(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 32);
}

/** The end of an identity that stands for the hidden parts, empty when nothing in them counts. */
function hiddenSuffix({ login, query }: HiddenParts): string {
  const counted = login === DEFAULT_SSH_LOGIN ? "" : login;
  return counted === "" && query === "" ? "" : `#${digestOf(JSON.stringify([counted, query]))}`;
}

/**
 * The identity of the scp form `user@host:path`. The path keeps its text, apart
 * from `%` and `@`: with an `@` in it, the plugin name in a key could end at two
 * places.
 */
function scpIdentity(address: string): string {
  const at = address.indexOf("@");
  const afterLogin = address.slice(at + 1);
  // An IPv6 literal in brackets holds colons of its own.
  const hostEnd = afterLogin.startsWith("[") ? afterLogin.indexOf("]") : 0;
  const colon = afterLogin.indexOf(":", hostEnd);
  const pathAndQuery = afterLogin.slice(colon + 1);
  const queryStart = pathAndQuery.indexOf("?");
  const pathEnd = queryStart === -1 ? pathAndQuery.length : queryStart;
  const path = pathAndQuery
    .slice(0, pathEnd)
    .replaceAll(/[%@]/g, (character) => encodeURIComponent(character));
  const suffix = hiddenSuffix({ login: address.slice(0, at), query: pathAndQuery.slice(pathEnd) });
  return `${afterLogin.slice(0, colon).toLowerCase()}:${path}${suffix}`;
}

/** The identity of an address with a protocol. */
function urlIdentity(address: string): string {
  const { protocol, host, pathname, search, username } = new URL(address);
  const login = SSH_PROTOCOLS.has(protocol) ? username : "";
  // WHATWG sets the host to lower case for http and https only.
  return `${protocol}//${host.toLowerCase()}${pathname}${hiddenSuffix({ login, query: search })}`;
}

/** The identity of a git address on another host than GitHub, or on this machine. */
function gitUrlIdentity({ raw, url }: UrlSource): string {
  if (isScpGitAddress(url)) {
    return scpIdentity(url);
  }

  // `url` has lost a `.git` at its end, and `raw` still has it.
  const address = FILE_ADDRESS.test(url) ? stripSlashAndFragment(raw).base : url;
  return urlIdentity(address);
}

/** The identity of the GitHub repository that `address` names, or nothing for another address. */
function gitHubIdentity(address: string): string | undefined {
  const repository = gitHubRepositoryNameOf(address);
  return repository === undefined ? undefined : `${GITHUB_HOST}/${repository}`;
}

/**
 * Gives the identity of a source. `place` is the real path of a `path` source,
 * which only the file system knows.
 */
export function sourceIdentityOf(source: ParsedSource, place: string): string {
  const base = baseIdentity(source, place);
  if ((source.kind === "github" || source.kind === "url") && source.path !== undefined) {
    return base + "#catalog=" + digestOf(source.path);
  }

  if (source.kind === "hosted" && source.settings) {
    return "settings:" + digestOf(JSON.stringify(source.settings));
  }

  return base;
}

function baseIdentity(source: ParsedSource, place: string): string {
  switch (source.kind) {
    case "github": {
      const name = `${source.owner}/${source.repo}`;
      // A name that no repository of GitHub can have stays as it is.
      return gitHubIdentity(`${GITHUB_ORIGIN}/${name}`) ?? `${GITHUB_HOST}/${name}`;
    }

    case "path":
      return place;
    case "url":
      return gitHubIdentity(source.url) ?? gitUrlIdentity(source);
    case "hosted":
      return `hosted:${urlIdentity(source.url)}`;
    case "git-subdir":
    case "npm":
    case "unknown":
      return `${source.kind}:${digestOf(source.raw)}`;
  }
}
