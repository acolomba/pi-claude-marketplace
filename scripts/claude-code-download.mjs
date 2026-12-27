import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { gunzipSync } from "node:zlib";

/**
 * What the release check reads from outside: the registry, the documentation, and the changelog of
 * Claude Code (PLDG-04, D-CPL3-03). It is the one part of the check with the network. Everything
 * that it returns is data of a stranger (D-CPL3-08): nothing of it runs, and no file of a package is
 * unpacked to the disk. A request names public packages and pages only.
 */

const MIB = 2 ** 20;
const TRIES = 3;
const MOST_HOPS = 5;
const TIMEOUT_MS = 30_000;
const MOST_UNPACKED = 64 * MIB;
const BLOCK = 512;

const HOSTS = new Set(["registry.npmjs.org", "code.claude.com", "raw.githubusercontent.com"]);

// The content type and the greatest size of each kind of source.
const KINDS = {
  json: { type: "application/json", limit: 2 * MIB },
  archive: { type: "application/octet-stream", limit: 20 * MIB },
  page: { type: "text/markdown", limit: 5 * MIB },
  changelog: { type: "text/plain", limit: 5 * MIB },
};

const REGISTRY = "https://registry.npmjs.org";
const CLAUDE_CODE = "@anthropic-ai/claude-code";
const SDK = "@anthropic-ai/claude-agent-sdk";
const PAGES = "https://code.claude.com/docs/en";
const CHANGELOG = "https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md";
const VERSION = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/;
const CHECKSUM = /^sha512-[A-Za-z0-9+/]{86}==$/;

/** A source, or a place in one, that the check could not read. The message names it. */
export class CouldNotRead extends Error {
  constructor(message, { again = false } = {}) {
    super(message);
    this.name = "CouldNotRead";
    this.again = again;
  }
}

/** `names`, when there are as many of them at `place` as a working reader finds (D-CPL3-06). */
export function atLeast(floor, names, place) {
  if (names.length < floor) {
    throw new CouldNotRead(
      `${place}: gives ${names.length} names, and a working reader finds ${floor} at least`,
    );
  }

  return names;
}

// The address that `target` names, seen from the address `from`.
function addressOf(target, from) {
  const { protocol, host, username, password, href } = URL.parse(target, from) ?? {};

  if (protocol !== "https:" || !HOSTS.has(host) || username !== "" || password !== "") {
    throw new CouldNotRead("leads to an address that the check does not read");
  }

  return href;
}

const noAnswer = ({ cause, message }) =>
  new CouldNotRead(`gave no whole answer (${cause?.code ?? message})`, { again: true });

// Ends an answer that nobody reads. Its body can be broken already, and that changes nothing.
const drop = ({ body }) => body?.cancel().catch(() => undefined);

// Follows each redirect itself, so that no host outside the list gets a request.
async function answerOf(address, signal, from, hops = 0) {
  const url = addressOf(address, from);
  const answer = await fetch(url, { redirect: "manual", signal }).catch((error) => {
    throw noAnswer(error);
  });
  const target = answer.status >= 300 && answer.status < 400 && answer.headers.get("location");

  if (!target) {
    return { answer, url };
  }

  if (hops === MOST_HOPS) {
    throw new CouldNotRead(`leads on more than ${MOST_HOPS} times`);
  }

  await drop(answer);

  return answerOf(target, signal, url, hops + 1);
}

async function bytesOf(answer, limit) {
  const parts = [];
  let size = 0;

  for await (const part of answer.body ?? []) {
    size += part.length;

    if (size > limit) {
      throw new CouldNotRead(`is larger than ${limit} bytes`);
    }

    parts.push(part);
  }

  return Buffer.concat(parts);
}

function checkedBytes(bytes, { limit }) {
  if (bytes.length === 0) {
    throw new CouldNotRead("holds no bytes");
  }

  if (bytes.length > limit) {
    throw new CouldNotRead(`is larger than ${limit} bytes`);
  }

  return bytes;
}

function refusalOf({ status, headers }, { type }) {
  if (status !== 200) {
    return new CouldNotRead(`answers with the status ${status}`, {
      again: status === 429 || status >= 500,
    });
  }

  return (headers.get("content-type") ?? "").startsWith(type)
    ? undefined
    : new CouldNotRead(`is not of the type ${type}`);
}

async function downloadOnce(address, kind) {
  const { answer, url } = await answerOf(address, AbortSignal.timeout(TIMEOUT_MS));
  const refusal = refusalOf(answer, kind);

  if (refusal !== undefined) {
    await drop(answer);

    throw refusal;
  }

  const bytes = await bytesOf(answer, kind.limit).catch((error) => {
    throw error instanceof CouldNotRead ? error : noAnswer(error);
  });

  return { bytes: checkedBytes(bytes, kind), movedTo: url === address ? undefined : url };
}

async function download(address, kind, tries = 1) {
  try {
    return await downloadOnce(address, kind);
  } catch (error) {
    if (!(error instanceof CouldNotRead) || !error.again || tries === TRIES) {
      throw error;
    }
  }

  await pause(1000 * 2 ** tries);

  return download(address, kind, tries + 1);
}

// A saved source stands under `<folder>/<host>/<path>`.
function savedFile(folder, address) {
  const { host, pathname } = new URL(address);

  return path.join(folder, host, pathname);
}

function readSaved(folder, address, kind) {
  try {
    return { bytes: checkedBytes(readFileSync(savedFile(folder, address)), kind) };
  } catch (error) {
    throw error instanceof CouldNotRead ? error : new CouldNotRead(`is not saved (${error.code})`);
  }
}

function save(folder, address, bytes) {
  const file = savedFile(folder, address);

  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, bytes);
}

const textAt = (header, start, length) => {
  const field = header.subarray(start, start + length);
  const end = field.indexOf(0);

  return field.toString("latin1", 0, end === -1 ? length : end);
};

// Octal digits only. `parseInt` takes a sign too, and a negative size would never end the walk.
function numberAt(header, start, length) {
  const digits = textAt(header, start, length).trim();

  if (!/^[0-7]{1,12}$/.test(digits)) {
    throw new CouldNotRead("holds an archive header that is not valid");
  }

  return Number.parseInt(digits, 8);
}

function headerAt(tar, at) {
  const header = tar.subarray(at, at + BLOCK);
  // The sum counts its own field as spaces.
  const sum = header.reduce(
    (total, byte, place) => total + (place >= 148 && place < 156 ? 32 : byte),
    0,
  );

  if (header.length < BLOCK || numberAt(header, 148, 8) !== sum) {
    throw new CouldNotRead("holds an archive header that is not valid");
  }

  const prefix = textAt(header, 345, 155);
  const name = textAt(header, 0, 100);

  return {
    name: prefix === "" ? name : `${prefix}/${name}`,
    size: numberAt(header, 124, 12),
    isFile: ["0", ""].includes(textAt(header, 156, 1)),
  };
}

function unpacked(archive) {
  try {
    return gunzipSync(archive, { maxOutputLength: MOST_UNPACKED });
  } catch (error) {
    throw new CouldNotRead(`does not unpack (${error.code})`);
  }
}

/** The text of each file in `wanted`, out of a gzipped tar archive. */
function filesOf(archive, wanted) {
  const tar = unpacked(archive);
  const files = new Map();

  for (let at = 0; at < tar.length && tar[at] !== 0;) {
    const { name, size, isFile } = headerAt(tar, at);
    const start = at + BLOCK;

    if (wanted.includes(name)) {
      if (!isFile || files.has(name) || start + size > tar.length) {
        throw new CouldNotRead(`does not hold ${name} as one whole file`);
      }

      files.set(name, tar.toString("utf8", start, start + size));
    }

    at = start + Math.ceil(size / BLOCK) * BLOCK;
  }

  const lost = wanted.find((name) => !files.has(name));

  if (lost !== undefined) {
    throw new CouldNotRead(`holds no ${lost}`);
  }

  return files;
}

function checkedChecksum(value) {
  if (typeof value !== "string" || !CHECKSUM.test(value)) {
    throw new CouldNotRead("names no sha512 checksum");
  }

  return value;
}

const checksumOf = (bytes) => `sha512-${createHash("sha512").update(bytes).digest("base64")}`;

function checkedVersion(value) {
  if (typeof value !== "string" || !VERSION.test(value)) {
    throw new CouldNotRead("names no version of three numbers");
  }

  return value;
}

/** `left` minus `right`, by the three numbers of a version. */
export function compareVersions(left, right) {
  const [one, two] = [left, right].map((version) => version.split(".").map(Number));
  const place = one.findIndex((number, index) => number !== two[index]);

  return place === -1 ? 0 : one[place] - two[place];
}

/**
 * The reader of every source. `sources` is a folder with saved sources that it reads in place of the
 * network, and `saveTo` one in which it keeps what it read.
 */
export function createReader({ sources, saveTo }) {
  const moved = new Map();

  async function read(address, kindName) {
    const kind = KINDS[kindName];

    if (sources !== undefined) {
      return readSaved(sources, address, kind).bytes;
    }

    const { bytes, movedTo } = await download(address, kind);

    if (movedTo !== undefined) {
      moved.set(address, movedTo);
    }

    if (saveTo !== undefined) {
      save(saveTo, address, bytes);
    }

    return bytes;
  }

  // Names the source in each error of `use`, which gets its bytes.
  async function from(address, kindName, use) {
    try {
      return use(await read(address, kindName));
    } catch (error) {
      if (error instanceof CouldNotRead) {
        error.message = `${address}: ${error.message}`;
      }

      throw error;
    }
  }

  const parsed = (text) => {
    try {
      return JSON.parse(text) ?? {};
    } catch {
      throw new CouldNotRead("is not JSON");
    }
  };

  const newestVersion = (name) =>
    from(`${REGISTRY}/-/package/${name}/dist-tags`, "json", (bytes) =>
      checkedVersion(parsed(bytes.toString("utf8")).latest),
    );

  return {
    /** The address of each source that moved, with its new one. */
    moved,

    newestClaudeCode: () => newestVersion(CLAUDE_CODE),
    newestSdk: () => newestVersion(SDK),

    /** The types of one release of the Agent SDK, with the Claude Code version that they describe. */
    async sdk(version) {
      const checksum = await from(`${REGISTRY}/${SDK}/${version}`, "json", (bytes) =>
        checkedChecksum(parsed(bytes.toString("utf8")).dist?.integrity),
      );

      return from(`${REGISTRY}/${SDK}/-/claude-agent-sdk-${version}.tgz`, "archive", (bytes) => {
        if (checksumOf(bytes) !== checksum) {
          throw new CouldNotRead("does not have the checksum that the registry names");
        }

        const files = filesOf(bytes, ["package/package.json", "package/sdk.d.ts"]);

        return {
          version,
          claudeCode: checkedVersion(parsed(files.get("package/package.json")).claudeCodeVersion),
          types: files.get("package/sdk.d.ts"),
        };
      });
    },

    page: (name) => from(`${PAGES}/${name}.md`, "page", (bytes) => bytes.toString("utf8")),
    changelog: () => from(CHANGELOG, "changelog", (bytes) => bytes.toString("utf8")),
  };
}
