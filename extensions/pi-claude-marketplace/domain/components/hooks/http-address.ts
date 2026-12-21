import { expandIpv6 } from "../../../shared/ipv6.ts";

// D-RG11-03 blocks individual cloud service addresses outside link-local ranges.
const METADATA = new Set(
  [
    [100, 100, 100, 200],
    [168, 63, 129, 16],
    [192, 0, 0, 192],
  ].map((octets) => octets.join(".")),
);

const METADATA_V6 = new Set([
  "fd000ec2000000000000000000000254", // fd00:ec2::254
  "fd000ec2000000000000000000000023", // fd00:ec2::23
  "fd2000ce000000000000000000000254", // fd20:ce::254
  "fd00a9fea9fe00000000000000000001", // fd00:a9fe:a9fe::1
]);

interface Address {
  readonly reserved: boolean;
  readonly private: boolean;
  readonly loopback: boolean;
}

function ipv4(address: string): Address {
  const [first, second = 0] = address.split(".").map(Number);
  const local = first === 169 && second === 254;
  return {
    loopback: first === 127,
    reserved: local || METADATA.has(address),
    private:
      local ||
      first === 0 ||
      first === 10 ||
      (first === 192 && second === 168) ||
      (first === 100 && second >= 64 && second <= 127) ||
      (first === 172 && second >= 16 && second <= 31),
  };
}

function embeddedAddress(digits: string, start: number): Address {
  const octets = [0, 2, 4, 6].map((offset) =>
    Number.parseInt(digits.slice(start + offset, start + offset + 2), 16),
  );
  return ipv4(octets.join("."));
}

function classify(address: string): Address {
  if (!address.includes(":")) {
    return ipv4(address);
  }

  const digits = expandIpv6(address);
  if (digits.startsWith("00000000000000000000ffff")) {
    return embeddedAddress(digits, 24);
  }

  // Only mapped IPv4 inherits the private and loopback rules. Compatible,
  // NAT64 and 6to4 addresses inherit the reserved range check alone.
  const first = Number.parseInt(digits.slice(0, 4), 16);
  const local = (first & 0xffc0) === 0xfe80;
  const tail =
    digits.startsWith("000000000000000000000000") || digits.startsWith("0064ff9b0000000000000000");
  return {
    loopback: digits === "00000000000000000000000000000001",
    private: local || (first & 0xfe00) === 0xfc00 || digits === "00000000000000000000000000000000",
    reserved:
      local ||
      METADATA_V6.has(digits) ||
      (tail && embeddedAddress(digits, 24).reserved) ||
      (first === 0x2002 && embeddedAddress(digits, 4).reserved),
  };
}

/** Identifies direct loopback routes and checks the normalized address in a hook URL. */
export function hookDestination(url: URL): { loopback: boolean; refusal?: string } {
  const host = url.hostname;
  if (!host.startsWith("[") && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    return { loopback: host === "localhost" || host === "localhost." };
  }

  const address = host.startsWith("[") ? host.slice(1, -1) : host;
  const { loopback, reserved } = classify(address);
  if (reserved) {
    return {
      loopback,
      refusal: `HTTP hook blocked: ${address} is a link-local, cloud metadata or reserved address. Use 127.0.0.1 or ::1 for a local server.`,
    };
  }

  return { loopback };
}

/** Applies the stricter name rules to one answer, preserving the resolver's spelling. */
export function resolvedAddressRefusal(name: string, address: string): string | undefined {
  const classification = classify(address);
  if (!classification.private && !classification.reserved) {
    return undefined;
  }

  const reason = classification.private
    ? " (private/link-local address)"
    : ", which HTTP hooks may not reach";
  return `HTTP hook blocked: ${name} resolves to ${address}${reason}. Loopback (127.0.0.1, ::1) is allowed for local dev.`;
}
