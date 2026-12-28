/** @fileoverview Public labels for the marketplace browser. */
import { isScpGitAddress } from "../../domain/git-url.ts";
import { isGitHubOwnerRepo, sourceLogical, type ParsedSource } from "../../domain/source.ts";
import { GITHUB_ORIGIN } from "../../shared/github-base-url.ts";
import { redactCredentials } from "../../shared/redact-credentials.ts";

const hidden = "[redacted source]";

// A second question mark and any additional equals signs belong to the value.
export function maskFields(fields: string): string {
  return fields.replace(/=[^&]*/gu, "=***");
}

function publicAddress(address: string): string | undefined {
  const query = address.indexOf("?");
  const base = query < 0 ? address : address.slice(0, query);
  const suffix = query < 0 ? "" : maskFields(address.slice(query));
  if (isScpGitAddress(base)) {
    return "***" + base.slice(base.indexOf("@")) + suffix;
  }

  // Validate the URL but retain the catalog's spelling of the path and port.
  const scheme = /^(?:https?|ssh|git\+ssh|ssh\+git|file):\/\//iu.exec(base)?.[0];
  if (!scheme || !URL.canParse(address) || /[\\#\p{Cc}]/u.test(address)) {
    return undefined;
  }

  const slash = base.indexOf("/", scheme.length);
  const authority = base.slice(scheme.length, slash < 0 ? base.length : slash);
  if (!authority && scheme !== "file://") {
    return undefined;
  }

  const at = authority.lastIndexOf("@");
  const safe = at < 0 ? base : scheme + "***" + base.slice(scheme.length + at);
  return safe + suffix;
}

/** Removes credentials before a source reaches any public browser row. */
export function marketplaceSource(source: ParsedSource): string {
  switch (source.kind) {
    case "path":
    case "npm":
      return redactCredentials(sourceLogical(source));
    case "hosted":
      return redactCredentials(publicAddress(source.url) ?? hidden);
    case "github":
    case "url":
    case "git-subdir": {
      const url =
        source.kind === "github"
          ? GITHUB_ORIGIN + "/" + source.owner + "/" + source.repo
          : source.url;
      const address =
        source.kind === "git-subdir" && isGitHubOwnerRepo(url) ? url : publicAddress(url);
      if (address === undefined) {
        return hidden;
      }

      const ref = source.ref === undefined ? "" : "#" + maskFields(source.ref);
      const subdir = source.kind === "git-subdir" ? "/" + redactCredentials(source.path) : "";
      return redactCredentials(address + ref) + subdir;
    }

    case "unknown":
      return hidden;
  }
}
