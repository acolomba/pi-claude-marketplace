import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, stat } from "node:fs/promises";
import { isAbsolute, join } from "node:path";

import Type from "typebox";
import { Compile } from "typebox/compile";

import { isErrnoException } from "../shared/errors.ts";
import { assertPathInside } from "../shared/path-safety.ts";

import { downloadArchive, MAX_DOWNLOAD_BYTES } from "./archive-download.ts";
import { extractMcpBundle } from "./archive-zip.ts";

import type { PreparedMcpBundle } from "../shared/types.ts";

const MANIFEST = Compile(
  Type.Object({
    name: Type.String({ minLength: 1 }),
    server: Type.Object({
      mcp_config: Type.Object({
        command: Type.String({ minLength: 1 }),
        args: Type.Optional(Type.Array(Type.String())),
        env: Type.Optional(Type.Record(Type.String(), Type.String())),
      }),
    }),
    user_config: Type.Optional(
      Type.Record(
        Type.String({ pattern: String.raw`^[A-Za-z_]\w*$` }),
        Type.Object(
          {
            required: Type.Optional(Type.Boolean()),
            sensitive: Type.Optional(Type.Boolean()),
            default: Type.Optional(Type.Unknown()),
          },
          { additionalProperties: true },
        ),
      ),
    ),
  }),
);

async function bundleConfig(tree: string, root: string) {
  const file = join(tree, "manifest.json");
  const manifest: unknown = JSON.parse(await readFile(file, "utf8"));
  if (!MANIFEST.Check(manifest)) {
    return undefined;
  }

  const required: string[] = [];
  const options = Object.fromEntries(
    Object.entries(manifest.user_config ?? {}).map(([key, option]) => {
      // A required bundle setting needs a saved value even if the author gives a default.
      const field = { ...option };
      if (field.required === true) {
        required.push("${user_config." + manifest.name + "." + key + "}");
      }

      if (field.required === true || field.sensitive === true) {
        delete field.default;
      }

      return [manifest.name + "." + key, field];
    }),
  );
  const fill = (value: string) =>
    value.replace(
      /\$\{(__dirname|user_config\.([^}]+))\}/g,
      (_match: string, variable: string, key: string) =>
        variable === "__dirname" ? root : "${user_config." + manifest.name + "." + key + "}",
    );
  const config = manifest.server.mcp_config;
  return {
    options,
    servers: {
      [manifest.name]: {
        ...config,
        ...(required.length > 0 && { _bundleRequired: required }),
        command: fill(config.command),
        ...(config.args && { args: config.args.map(fill) }),
        ...(config.env && {
          env: Object.fromEntries(
            Object.entries(config.env).map(([key, value]) => [key, fill(value)]),
          ),
        }),
      },
    },
  };
}

async function localBundle(source: string, work: string) {
  const info = await stat(source);
  if (!info.isFile() || info.size > MAX_DOWNLOAD_BYTES) {
    throw new Error("Invalid MCP bundle size.");
  }

  // Hash and unpack the same private copy even if the plugin changes during install.
  const file = join(work, "bundle.zip");
  await copyFile(source, file);
  return file;
}

async function bundleDigest(file: string) {
  const hash = createHash("sha256");
  const bytes: AsyncIterable<Uint8Array> = createReadStream(file);
  for await (const chunk of bytes) {
    hash.update(chunk);
  }

  return hash.digest("hex");
}

async function prepareBundle(source: string, cache: string, work: string) {
  const file = isAbsolute(source)
    ? await localBundle(source, work)
    : await downloadArchive({ url: source }, work);
  const root = join(cache, await bundleDigest(file));
  const tree = join(work, "tree");
  await mkdir(tree, { mode: 0o700 });
  await extractMcpBundle(file, tree);
  const servers = await bundleConfig(tree, root);
  if (servers !== undefined) {
    try {
      await rename(tree, root);
    } catch (error: unknown) {
      // The same archive may have been installed by another operation.
      if (!(isErrnoException(error) && ["EEXIST", "ENOTEMPTY"].includes(error.code))) {
        throw error;
      }

      await assertPathInside(cache, root, "cached MCP bundle");
    }
  }

  return servers;
}

/** Unpacks a contained file or guarded HTTPS download for a materializing command. */
export function mcpBundleReader(locations: {
  readonly scopeRoot: string;
  readonly extensionRoot: string;
}): (source: string) => Promise<PreparedMcpBundle | undefined> {
  return (source: string) => materializeMcpBundle(locations, source);
}

async function materializeMcpBundle(
  locations: { readonly scopeRoot: string; readonly extensionRoot: string },
  source: string,
): Promise<PreparedMcpBundle | undefined> {
  const cache = join(locations.extensionRoot, "mcpb");
  await assertPathInside(locations.scopeRoot, cache, "MCP bundle cache");
  await mkdir(cache, { recursive: true, mode: 0o700 });
  const work = await mkdtemp(join(cache, ".stage-"));
  try {
    // A broken bundle leaves other components available through --partial.
    return await prepareBundle(source, cache, work).catch(() => undefined);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
