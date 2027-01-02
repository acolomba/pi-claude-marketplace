import { readFile, stat } from "node:fs/promises";
import path from "node:path";

import { isPathInside } from "../shared/path-containment.ts";

import {
  copyManifestBoundary,
  isAbsenceError,
  locateManifestCandidate,
  type ManifestBoundary,
} from "./manifest-containment.ts";
import { MANIFEST_CANDIDATES } from "./manifest-path.ts";

async function readRegularFile(file: string): Promise<string | undefined> {
  try {
    return (await stat(file)).isFile() ? await readFile(file, "utf8") : undefined;
  } catch (error: unknown) {
    if (isAbsenceError(error)) {
      return undefined;
    }

    throw error;
  }
}

async function readBoundedJson(
  boundary: ManifestBoundary,
  relative: string,
  readText: (file: string) => Promise<string | undefined> = readRegularFile,
): Promise<unknown> {
  const root = boundary.pluginRoot;
  const file = path.join(root, relative);
  if (!isPathInside(root, file)) {
    throw new Error("Component file escapes the plugin root");
  }

  const location = await locateManifestCandidate(boundary, file);
  if (location.kind === "absent") {
    return undefined;
  }

  if (location.kind !== "open") {
    throw new Error("Cannot resolve the component file inside the plugin");
  }

  const text = await readText(location.path);
  return text === undefined ? undefined : JSON.parse(text);
}

/** A component file must stay inside the plugin even when its manifest can link into the marketplace. */
export function readPluginJson(
  root: string,
  relative: string,
  readText?: (file: string) => Promise<string | undefined>,
): Promise<unknown> {
  return readBoundedJson(copyManifestBoundary(root), relative, readText);
}

/** Reads the first available manifest. An unusable candidate stops the search. */
export async function installedManifest(root: string | ManifestBoundary): Promise<unknown> {
  const boundary = typeof root === "string" ? copyManifestBoundary(root) : root;
  for (const candidate of MANIFEST_CANDIDATES) {
    // eslint-disable-next-line no-await-in-loop -- only absence permits the next candidate
    const manifest = await readBoundedJson(boundary, candidate);
    if (manifest !== undefined) {
      return manifest;
    }
  }

  return {};
}
