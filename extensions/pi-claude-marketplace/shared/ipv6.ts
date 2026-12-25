/** Expands a bare IPv6 address, including a dotted IPv4 tail, to 32 hex digits. */
export function expandIpv6(address: string): string {
  // The URL parser drops tabs and newlines and accepts paths after a host.
  if (/[^a-fA-F0-9:.]/.test(address)) {
    throw new TypeError("Invalid IPv6 address");
  }

  const host = new URL(`http://[${address}]`).hostname.slice(1, -1);
  const hex = (part: string): string =>
    part
      .split(":")
      .filter((group) => group !== "")
      .map((group) => group.padStart(4, "0"))
      .join("");
  const gap = host.indexOf("::");
  if (gap === -1) {
    return hex(host);
  }

  const head = hex(host.slice(0, gap));
  const tail = hex(host.slice(gap + 2));
  return head + "0".repeat(32 - head.length - tail.length) + tail;
}
