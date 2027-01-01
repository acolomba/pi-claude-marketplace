/** @fileoverview Fetches one plugin from npm without installing its dependencies. */

import { lstat, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import npa from "npm-package-arg";
import { satisfies, valid } from "semver";

import {
  createPackageManagerRunner,
  NODE_PACKAGE_MANAGER_HOST,
  NODE_PACKAGE_MANAGER_SPAWN,
  type PackageManagerRunner,
} from "./package-manager.ts";
import { extractPackage } from "./package-tar.ts";

const FORGES = new Set([
  // eslint-disable-next-line local/no-github-literal -- npm tarball host exclusion
  "github.com",
  // eslint-disable-next-line local/no-github-literal -- npm tarball host exclusion
  "gist.github.com",
  "bitbucket.org",
  "git.sr.ht",
]);

function registryUrl(link: string): URL {
  const url = new URL(link);
  if (!/^https?:\/\//i.test(link) || /[\s\\#]/.test(link) || url.username || url.password) {
    throw new Error("Invalid npm URL.");
  }

  return url;
}

function packageSpec(raw: string, version?: string) {
  const spec = npa(raw);
  if (spec.type === "remote" && spec.rawSpec === raw) {
    const url = registryUrl(raw);
    const host = url.hostname.replace(/^(?:www\.)+/, "").replace(/\.$/, "");
    if (
      FORGES.has(host) ||
      (host === "gitlab.com" &&
        (!url.pathname.startsWith("/api/v4/") || !url.pathname.includes("/-/")))
    ) {
      throw new Error("Unsupported npm tarball host.");
    }

    return { spec, url };
  }

  // An inline selector wins. Classify the exact argument npm will see.
  const selected = spec.name === raw && version !== undefined ? npa(`${raw}@${version}`) : spec;
  if (
    !selected.name ||
    !["version", "range", "tag"].includes(selected.type) ||
    raw.startsWith("-")
  ) {
    throw new Error("Unsupported npm package.");
  }

  return { spec: selected, url: undefined };
}

function npmRunner(timeoutMs: number): PackageManagerRunner {
  return createPackageManagerRunner({
    spawn: NODE_PACKAGE_MANAGER_SPAWN,
    host: NODE_PACKAGE_MANAGER_HOST,
    env: process.env,
    timeoutMs,
    killGraceMs: 5000,
  });
}

const runNpm: PackageManagerRunner = (request) =>
  npmRunner(request.args[0] === "config" ? 30_000 : 60_000)(request);

async function packedFile(output: string, work: string, spec: npa.Result) {
  const rows: unknown = JSON.parse(output);
  if (!Array.isArray(rows) || rows.length !== 1) {
    throw new Error("Expected one npm package.");
  }

  const row: unknown = rows[0];
  if (
    !row ||
    typeof row !== "object" ||
    !("filename" in row) ||
    !("name" in row) ||
    !("version" in row)
  ) {
    throw new Error("Missing npm metadata.");
  }

  const { filename, name, version } = row;
  if (
    typeof name !== "string" ||
    typeof version !== "string" ||
    !valid(version) ||
    (spec.name && name !== spec.name) ||
    (["range", "version"].includes(spec.type) &&
      !satisfies(version, spec.rawSpec, { includePrerelease: true }))
  ) {
    throw new Error("Wrong npm release.");
  }

  const files = (await readdir(work)).filter((entry) => entry.endsWith(".tgz"));
  if (
    files.length !== 1 ||
    filename !== files[0] ||
    typeof filename !== "string" ||
    /[\\:]/.test(filename)
  ) {
    throw new Error("Invalid tarball filename.");
  }

  const file = join(work, filename);
  if (!(await lstat(file)).isFile()) {
    throw new Error("Invalid npm artifact.");
  }

  return { file, name, version };
}

/** Packs one npm source in private staging. The caller owns the work directory. */
export async function materializeNpm(
  source: { readonly package: string; readonly version?: string; readonly registry?: string },
  work: string,
  tree: string,
  signal?: AbortSignal,
  run: PackageManagerRunner = runNpm,
): Promise<string> {
  try {
    const { spec, url } = packageSpec(source.package, source.version);
    const registry = source.registry === undefined ? undefined : registryUrl(source.registry);
    const env = {
      npm_config_cache: join(work, "npm-cache"),
      npm_config_logs_dir: join(work, "npm-logs"),
      npm_config_pack_destination: work,
      npm_config_git: join(work, "git-is-disabled"),
    };
    async function command(args: string[]) {
      signal?.throwIfAborted();
      const reply = await run({ command: "npm", args, cwd: work, env, ...(signal && { signal }) });
      signal?.throwIfAborted();
      if (reply.code !== 0 || reply.error || reply.timedOut || reply.truncated) {
        throw new Error("Incomplete npm output.");
      }

      return reply.stdout;
    }

    // The empty project prevents a parent checkout's .npmrc from selecting the registry.
    await writeFile(join(work, "package.json"), "{}", { flag: "wx" });
    const plain = [url, registry].filter((target) => target?.protocol === "http:");
    if (plain.length > 0) {
      const current = registryUrl(
        (await command(["config", "get", "registry", "--workspaces=false"])).trim(),
      );
      if (plain.some((target) => target?.origin !== current.origin)) {
        throw new Error("Untrusted HTTP registry.");
      }
    }

    const options = registry ? ["--registry", registry.href] : [];
    const output = await command([
      "pack",
      "--ignore-scripts",
      "--json",
      ...options,
      "--",
      spec.raw,
    ]);
    const packed = await packedFile(output, work, spec);
    await extractPackage(packed.file, tree, signal);
    const manifest: unknown = JSON.parse(await readFile(join(tree, "package.json"), "utf8"));
    if (
      !manifest ||
      typeof manifest !== "object" ||
      !("name" in manifest) ||
      !("version" in manifest) ||
      manifest.name !== packed.name ||
      manifest.version !== packed.version
    ) {
      throw new Error("Wrong npm package manifest.");
    }

    return tree;
  } catch {
    // npm and its parser can include credentials in their errors.
    throw new Error("Invalid npm plugin source.");
  }
}
