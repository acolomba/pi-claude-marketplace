import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  hookDestination,
  resolvedAddressRefusal,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/http-address.ts";

const METADATA_V6 = ["fd00:ec2::254", "fd00:ec2::23", "fd20:ce::254", "fd00:a9fe:a9fe::1"];
const PRIVATE = [
  "0.0.0.0",
  "0.255.255.255",
  "10.0.0.1",
  "100.64.0.0",
  "100.127.255.255",
  "172.16.0.0",
  "172.31.255.255",
  "192.168.0.1",
  "fc00::",
  "fdff::1",
  "::",
  "::ffff:10.0.0.5",
];
const PUBLIC = [
  "100.63.255.255",
  "100.128.0.0",
  "172.15.255.255",
  "172.32.0.0",
  "169.253.255.255",
  "169.255.0.0",
  "198.18.0.1",
  "224.0.0.1",
  "240.0.0.1",
  "255.255.255.255",
  "192.0.0.8",
  "203.0.113.1",
  "fe7f::1",
  "ff02::1",
  "fec0::1",
  "2001:db8::5",
  "::ffff:0:a9fe:a9fe",
  "64:ff9b::a00:5",
  "2002:a00:5::1",
];
const CLASS_A = [
  ...METADATA_V6,
  "100.100.100.200",
  "169.254.0.0",
  "169.254.255.255",
  "fe80::",
  "febf::1",
  "::ffff:a9fe:a9fe",
];
const CLASS_B = [
  "168.63.129.16",
  "192.0.0.192",
  "::ffff:a83f:8110",
  "64:ff9b::a9fe:a9fe",
  "2002:a9fe:a9fe::1",
  "::a9fe:a9fe",
];

function target(address: string): URL {
  return new URL(`http://${address.includes(":") ? `[${address}]` : address}/`);
}

describe("hookDestination", () => {
  for (const address of [...CLASS_A, ...CLASS_B]) {
    test(`blocks literal ${address}`, () => {
      // arrange
      const url = target(address);

      // act
      const destination = hookDestination(url);

      // assert
      assert.deepStrictEqual(destination, {
        refusal: `HTTP hook blocked: ${address} is a link-local, cloud metadata or reserved address. Use 127.0.0.1 or ::1 for a local server.`,
        loopback: false,
      });
    });
  }

  for (const address of [
    "2852039166",
    "0251.0376.0251.0376",
    "0xa9fea9fe",
    "169.254.43518",
    "169.254.169.254.",
  ]) {
    test(`names the normalized metadata address of ${address}`, () => {
      // arrange
      const url = target(address);

      // act
      const destination = hookDestination(url);

      // assert
      assert.strictEqual(
        destination.refusal,
        "HTTP hook blocked: 169.254.169.254 is a link-local, cloud metadata or reserved address. Use 127.0.0.1 or ::1 for a local server.",
      );
    });
  }

  for (const address of [...PRIVATE, ...PUBLIC, "metadata.google.internal", "localhost.example"]) {
    test(`permits ${address} without bypassing the proxy`, () => {
      // arrange
      const url = target(address);

      // act
      const destination = hookDestination(url);

      // assert
      assert.deepStrictEqual(destination, { loopback: false });
    });
  }

  for (const address of [
    "localhost",
    "localhost.",
    "127.0.0.1",
    "127.5.6.7",
    "::1",
    "::ffff:127.0.0.1",
  ]) {
    test(`sends ${address} directly`, () => {
      // arrange
      const url = target(address);

      // act
      const destination = hookDestination(url);

      // assert
      assert.deepStrictEqual(destination, { loopback: true });
    });
  }
});

describe("resolvedAddressRefusal", () => {
  for (const address of [...PRIVATE, ...CLASS_A, "::ffff:169.254.169.254"]) {
    test(`refuses the private or link-local answer ${address}`, () => {
      // arrange
      const hostname = "hook.test";

      // act
      const refusal = resolvedAddressRefusal(hostname, address);

      // assert
      assert.strictEqual(
        refusal,
        `HTTP hook blocked: hook.test resolves to ${address} (private/link-local address). Loopback (127.0.0.1, ::1) is allowed for local dev.`,
      );
    });
  }

  for (const address of [...CLASS_B, "::169.254.169.254"]) {
    test(`refuses the reserved answer ${address}`, () => {
      // arrange
      const hostname = "hook.test";

      // act
      const refusal = resolvedAddressRefusal(hostname, address);

      // assert
      assert.strictEqual(
        refusal,
        `HTTP hook blocked: hook.test resolves to ${address}, which HTTP hooks may not reach. Loopback (127.0.0.1, ::1) is allowed for local dev.`,
      );
    });
  }

  for (const address of [...PUBLIC, "127.8.7.6", "::1", "::ffff:127.0.0.1"]) {
    test(`allows the answer ${address} even for a metadata name`, () => {
      // arrange
      const hostname = "metadata.google.internal";

      // act
      const refusal = resolvedAddressRefusal(hostname, address);

      // assert
      assert.strictEqual(refusal, undefined);
    });
  }
});
