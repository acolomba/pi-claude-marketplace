// domain/commit-pin.ts
//
// D-SG-40: the two pure checks of Claude Code's commit-pinned marketplace
// clone. A marketplace whose `ref` is a full lower-case commit id takes that
// path, and its clone asks for `--filter=blob:none` only over a transport
// that supports it.

/** Upstream `KL`: a full commit id in lower case, 40 hex digits (SHA-1) or 64 (SHA-256). */
const COMMIT_ID_RE = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

/** Upstream `it`: the transports whose clones take `--filter=blob:none`. */
const BLOB_FILTER_TRANSPORTS: ReadonlySet<string> = new Set(["https", "ssh"]);

/** A `<helper>::<address>` prefix, which names a git remote helper. */
const REMOTE_HELPER_RE = /^[A-Za-z0-9][A-Za-z0-9+.-]*(?=::)/;

/** A `scheme://` prefix, with the scheme as written. */
const URL_SCHEME_RE = /^([a-z][a-z0-9+.-]*):\/\//i;

/** A Windows drive path, such as `C:\x` or `C:/x`. */
const WINDOWS_DRIVE_RE = /^[A-Za-z]:[\\/]/;

/**
 * D-SG-40, upstream `KL`: whether `ref` is a full commit id in lower case.
 * A marketplace whose ref is one takes the commit-pinned path, so its checkout
 * ends at that commit. An id with capital letters is not one (SG-TRN-02).
 */
export function isCommitIdRef(ref: string): boolean {
  return COMMIT_ID_RE.test(ref);
}

/**
 * D-SG-40, upstream `uTs` over `Ae`: whether a commit-pinned clone of `url`
 * passes `--filter=blob:none`. It does for an `https://` URL, for an
 * `ssh://`, `git+ssh://`, or `ssh+git://` URL, and for the scp form
 * `user@host:path`. It does not for `http://`, `file://`, a local path, or a
 * `<helper>::` address. The scheme is compared as written, as Claude Code
 * compares it. On Windows a drive path is a local path.
 */
export function acceptsBlobFilter(
  url: string,
  platform: NodeJS.Platform = process.platform,
): boolean {
  return BLOB_FILTER_TRANSPORTS.has(gitTransportOf(url, platform));
}

/** Upstream `Ae`: the transport git uses for `url`. */
function gitTransportOf(url: string, platform: NodeJS.Platform): string {
  const helper = REMOTE_HELPER_RE.exec(url)?.[0];
  if (helper !== undefined) {
    return helper;
  }

  const scheme = URL_SCHEME_RE.exec(url)?.[1];
  if (scheme !== undefined) {
    return scheme === "git+ssh" || scheme === "ssh+git" ? "ssh" : scheme;
  }

  const colon = url.indexOf(":");
  const slash = url.indexOf("/");
  const localPath =
    colon === -1 ||
    (slash !== -1 && slash < colon) ||
    (platform === "win32" && WINDOWS_DRIVE_RE.test(url));
  return localPath ? "file" : "ssh";
}
