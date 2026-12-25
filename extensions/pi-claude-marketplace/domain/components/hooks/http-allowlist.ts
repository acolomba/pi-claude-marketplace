// D-RG11-02: apply this default only if every participating file omits the list.
const HTTP_HOOK_URLS_WHEN_UNSET = ["*"];

// URL cannot parse a wildcard port. Normalize only the scheme and host here.
function normalizePattern(pattern: string): string {
  return pattern
    .replaceAll(" ", "%20")
    .replace(/^([^:/?#]+):\/\/([^/?#]*)/u, (_prefix: string, scheme: string, authority: string) => {
      const protocol = scheme.toLowerCase();
      const start = authority.lastIndexOf("@") + 1;
      const credentials = authority.slice(0, start);
      const host = authority
        .slice(start)
        .toLowerCase()
        .replace(/\.(?=:|$)/u, "");
      const defaultPort =
        (protocol === "https" && host.endsWith(":443")) ||
        (protocol === "http" && host.endsWith(":80"));
      const normalized = defaultPort ? host.slice(0, host.lastIndexOf(":")) : host;
      return `${protocol}://${credentials}${normalized}`;
    });
}

// Reserve the suffix first so that a middle segment cannot overlap it.
function matches(target: string, pattern: string): boolean {
  // A string separator leaves at least one segment, even for an empty pattern.
  const [prefix, ...segments] = pattern.split("*") as [string, ...string[]];
  const suffix = segments.pop();
  if (suffix === undefined) {
    return target === prefix;
  }

  if (!target.startsWith(prefix) || !target.endsWith(suffix)) {
    return false;
  }

  let offset = prefix.length;
  for (const segment of segments) {
    const index = target.indexOf(segment, offset);
    if (index < 0) {
      return false;
    }

    offset = index + segment.length;
  }

  return offset <= target.length - suffix.length;
}

/** Matches the full request URL, including its query. Only `*` is a wildcard. */
export function allowsHttpHook(
  url: URL,
  patterns: readonly string[] = HTTP_HOOK_URLS_WHEN_UNSET,
): boolean {
  const target = new URL(url);
  target.hostname = target.hostname.replace(/\.$/u, "");
  const href = target.href;
  target.username = "";
  target.password = "";
  return patterns.some((pattern) => {
    const normalized = normalizePattern(pattern);
    // A wildcard must not mistake the username for the destination host.
    return (
      matches(href, normalized) &&
      (href === target.href ||
        /^[^/]+:\/\/[^/?#]*@/u.test(normalized) ||
        matches(target.href, normalized))
    );
  });
}
