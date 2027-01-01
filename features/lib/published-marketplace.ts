/**
 * @fileoverview A marketplace published as one source kind.
 *
 * The dir and file kinds write the path fixture under the sandbox HOME. The
 * url and github kinds write the same files in a work tree there and publish
 * them as a commit in a bare repository that the run's git host serves. Every
 * later change to a git marketplace writes the work tree the same way and
 * pushes a new commit, so Pi sees it through a clone or fetch (HOST-01). The
 * github kind publishes the same way; its source is the `owner/repo`
 * shorthand, which the GitHub base override sends to the git host (GHB-01).
 * The hosted kind writes the same files in a work tree there and has the git
 * host serve its manifest as one catalog file at an https URL; every later
 * change to it serves the manifest's new bytes again (D-PL5-06).
 * The git-folder kind writes the dir fixture in a folder that is a git work
 * tree with no remote, which the user adds by its path; every later change is
 * a new local commit there, and its release tags stay in the folder (TAGS-01).
 */

import assert from "node:assert/strict";
import {
  chmod,
  cp,
  mkdir,
  readdir,
  readFile,
  rm,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";

import {
  commitGitWorkTree,
  initGitWorkTree,
  publishGitRepository,
  pushGitBranch,
  pushGitRepository,
  pushGitTag,
  tagGitCommit,
} from "./git-marketplace.ts";
import { runGit } from "./hermetic-git.ts";
import {
  writeDependencyAllowance,
  writeInvalidManifest,
  writeLinkedSkillFile,
  writeMalformedManifest,
  writeManifestText,
  writeMarketplace,
  writeMarketplaceDescription,
} from "./path-marketplace.ts";
import { cutQuotedPaths } from "./run-tokens.ts";

import type { OfferedPlugin } from "./path-marketplace.ts";

/** A kind of source a marketplace is published as. */
export type SourceKind = "dir" | "file" | "url" | "github" | "hosted" | "git-folder";

const SOURCE_KINDS: readonly SourceKind[] = [
  "dir",
  "file",
  "url",
  "github",
  "hosted",
  "git-folder",
];

// The file a hosted marketplace's manifest is served as, unless a scenario names another.
const HOSTED_MANIFEST = "marketplace.json";

/**
 * A way a manifest is broken: JSON that does not parse, or JSON that breaks
 * the manifest schema.
 */
export type ManifestProblem = "malformed" | "schema-invalid";

const MANIFEST_WRITERS: Readonly<
  Record<ManifestProblem, (manifestFile: string, name: string) => Promise<void>>
> = {
  malformed: writeMalformedManifest,
  "schema-invalid": writeInvalidManifest,
};

/**
 * The git host as the publishing code needs it: where it keeps and serves
 * repositories, and the catalog files it serves. A repository or a file
 * belongs to an owner, the host's default owner when a caller names none.
 */
export interface GitRepositoryHost {
  /** Returns the bare repository the host serves for `directory` of `owner`. */
  repositoryPath(directory: string, owner?: string): string;
  /** Returns the URL a user types to clone the repository `directory` of `owner`. */
  repositoryUrl(directory: string, owner?: string): string;
  /** Returns the `owner/repo` shorthand a user types for the repository `directory` of `owner`. */
  repositoryShorthand(directory: string, owner?: string): string;
  /** Serves `bytes` as the file `file` of `directory` of `owner`, replacing any bytes served there. */
  serveFile(directory: string, file: string, bytes: Buffer, owner?: string): void;
  /** Returns the URL a user types to read the file `file` of `directory` of `owner`. */
  fileUrl(directory: string, file: string, owner?: string): string;
  /** The owner a repository is served under when a caller names none. */
  readonly defaultOwner: string;
  /** The scratch HOME of every git that writes the host's repositories. */
  readonly gitHome: string;
}

/** Where marketplaces are published: local directories and the run's git host. */
export interface PublicationSites {
  readonly marketplacesRoot: string;
  readonly gitHost: GitRepositoryHost;
}

/**
 * A marketplace published as a local path: its kind, the directory it is
 * published in, the source a user types to add it, and its manifest.
 */
export interface PathPublication {
  readonly kind: "dir" | "file";
  readonly root: string;
  readonly source: string;
  readonly manifestPath: string;
}

/**
 * A marketplace published as a git repository: `root` is the work tree that
 * holds its files, `owner` and `repository` the owner and directory the git
 * host serves it under, and `bareRepository` the repository the host serves.
 * `gitHome` is the HOME of the git that commits and publishes it.
 */
export interface GitPublication {
  readonly kind: "url" | "github";
  readonly root: string;
  readonly source: string;
  readonly manifestPath: string;
  readonly owner: string;
  readonly repository: string;
  readonly bareRepository: string;
  readonly gitHome: string;
}

/**
 * A marketplace published as one catalog file the git host serves: `root` is
 * the work tree that holds its files, and `owner` and `directory` are where
 * the host serves its manifest as `file`. `host` serves the manifest again
 * after every change.
 */
export interface HostedPublication {
  readonly kind: "hosted";
  readonly root: string;
  readonly source: string;
  readonly manifestPath: string;
  readonly owner: string;
  readonly directory: string;
  readonly file: string;
  readonly host: Pick<GitRepositoryHost, "serveFile">;
}

/**
 * A marketplace published as a local folder that is a git work tree with no
 * remote: `root` is the folder the user adds by its path, which is also its
 * `source`. `gitHome` is the HOME of the git that commits and tags it.
 */
export interface LocalGitPublication {
  readonly kind: "git-folder";
  readonly root: string;
  readonly source: string;
  readonly manifestPath: string;
  readonly gitHome: string;
}

/** A published marketplace of any source kind. */
export type PublishedMarketplace =
  PathPublication | GitPublication | HostedPublication | LocalGitPublication;

/**
 * Returns the key of the saved options of the plugin `id`, `<plugin>@<marketplace>`,
 * whose marketplace a scenario published as a local folder: the plugin name and
 * that folder (D-PO-06).
 */
export function savedOptionsKey(
  id: string,
  published: (marketplace: string) => PublishedMarketplace,
): string {
  const at = id.lastIndexOf("@");
  const { kind, root } = published(id.slice(at + 1));
  if (kind !== "dir" && kind !== "file") {
    throw new Error(`${id} comes from no local folder, so its key is not the folder`);
  }

  return `${id.slice(0, at)}@${root}`;
}

/** Has the git host serve the manifest of `published` as it is in the work tree now. */
async function serveHostedManifest(published: HostedPublication): Promise<void> {
  const bytes = await readFile(published.manifestPath);
  published.host.serveFile(published.directory, published.file, bytes, published.owner);
}

/** Returns the source kind `text` names, throwing on any other text. */
export function parseSourceKind(text: string): SourceKind {
  const kind = SOURCE_KINDS.find((candidate) => candidate === text);
  if (kind === undefined) {
    throw new Error(`unknown source kind "${text}"; expected one of ${SOURCE_KINDS.join(", ")}`);
  }

  return kind;
}

/**
 * Runs `write`, which changes the files of `published`. For a git
 * publication, it then commits the change and pushes it to the bare
 * repository the git host serves. For a git-folder publication, it commits
 * the change in the folder and pushes nothing, so the folder's HEAD moves past
 * any release tag. For a hosted publication, it serves the manifest's new
 * bytes.
 */
async function changePublication(
  published: PublishedMarketplace,
  write: () => Promise<void>,
): Promise<void> {
  switch (published.kind) {
    case "dir":
    case "file":
      await write();
      return;
    case "url":
    case "github":
      await write();
      await pushGitRepository(published.root, published.gitHome);
      return;
    case "git-folder":
      await write();
      await commitGitWorkTree(published.root, published.gitHome);
      return;
    case "hosted":
      await write();
      await serveHostedManifest(published);
      return;
  }
}

async function requireAbsent(location: string, directory: string): Promise<void> {
  await assert.rejects(
    stat(location),
    { code: "ENOENT" },
    `${directory} already holds a marketplace`,
  );
}

/**
 * Returns the directory that a `kind` marketplace published in `directory`
 * lives in, failing when a marketplace is published there already. A git
 * marketplace lives in a work tree under the marketplaces root and is served
 * as a commit in a bare repository on the git host, so neither may exist. A
 * hosted or git-folder marketplace lives in a work tree under the marketplaces
 * root.
 */
export async function requireFreeRoot(
  sites: PublicationSites,
  directory: string,
  kind: SourceKind,
): Promise<string> {
  const root = path.join(sites.marketplacesRoot, directory);
  switch (kind) {
    case "dir":
    case "file":
    case "hosted":
    case "git-folder":
      await requireAbsent(root, directory);
      return root;
    case "url":
    case "github":
      await requireAbsent(root, directory);
      await requireAbsent(sites.gitHost.repositoryPath(directory), directory);
      return root;
  }
}

/**
 * Publishes the marketplace `name` at `sites` as a `kind` source offering
 * `plugins`, in a directory of its own name. A file source is the manifest
 * inside `.claude-plugin/`.
 */
export function publishMarketplace(
  sites: PublicationSites,
  name: string,
  kind: SourceKind,
  plugins: readonly OfferedPlugin[],
): Promise<PublishedMarketplace> {
  return publishMarketplaceIn(sites, name, name, kind, plugins);
}

/**
 * Publishes a marketplace whose manifest declares `name` in the directory
 * `directory` at `sites`, as a `kind` source offering `plugins`. For a git
 * kind, `directory` is the repository the git host serves (ADD-04). For the
 * hosted kind, the git host serves the manifest as
 * `<directory>/marketplace.json` under its default owner.
 */
export async function publishMarketplaceIn(
  sites: PublicationSites,
  directory: string,
  name: string,
  kind: SourceKind,
  plugins: readonly OfferedPlugin[],
): Promise<PublishedMarketplace> {
  const root = path.join(sites.marketplacesRoot, directory);
  const manifestPath = path.join(root, ".claude-plugin", "marketplace.json");
  switch (kind) {
    case "dir":
      await writeMarketplace(root, name, plugins, manifestPath);
      return { kind, root, source: root, manifestPath };
    case "file":
      await writeMarketplace(root, name, plugins, manifestPath);
      return { kind, root, source: manifestPath, manifestPath };
    case "url":
    case "github": {
      const { gitHost } = sites;
      const bareRepository = gitHost.repositoryPath(directory);
      await writeMarketplace(root, name, plugins, manifestPath);
      await publishGitRepository(root, bareRepository, gitHost.gitHome);
      return {
        kind,
        root,
        source:
          kind === "url"
            ? gitHost.repositoryUrl(directory)
            : gitHost.repositoryShorthand(directory),
        manifestPath,
        owner: gitHost.defaultOwner,
        repository: directory,
        bareRepository,
        gitHome: gitHost.gitHome,
      };
    }

    case "hosted":
      return publishHosted(sites, directory, name, plugins, HOSTED_MANIFEST);
    case "git-folder": {
      const { gitHome } = sites.gitHost;
      await writeMarketplace(root, name, plugins, manifestPath);
      await initGitWorkTree(root, gitHome);
      return { kind, root, source: root, manifestPath, gitHome };
    }
  }
}

/**
 * Publishes the marketplace `name` in `directory` at `sites` as a hosted
 * catalog offering `plugins`, which the git host serves as
 * `<directory>/<file>` under its default owner.
 */
async function publishHosted(
  sites: PublicationSites,
  directory: string,
  name: string,
  plugins: readonly OfferedPlugin[],
  file: string,
): Promise<HostedPublication> {
  const { gitHost } = sites;
  const root = path.join(sites.marketplacesRoot, directory);
  const manifestPath = path.join(root, ".claude-plugin", "marketplace.json");
  await writeMarketplace(root, name, plugins, manifestPath);
  const published: HostedPublication = {
    kind: "hosted",
    root,
    source: gitHost.fileUrl(directory, file),
    manifestPath,
    owner: gitHost.defaultOwner,
    directory,
    file,
    host: gitHost,
  };
  await serveHostedManifest(published);
  return published;
}

/**
 * Publishes the marketplace `name` at `sites` as a hosted catalog that offers
 * no plugin, which the git host serves as `<name>/<file>`.
 */
export function publishHostedMarketplace(
  sites: PublicationSites,
  name: string,
  file: string,
): Promise<HostedPublication> {
  return publishHosted(sites, name, name, [], file);
}

// The GitHub organization Claude Code reserves its official marketplace names
// for, and the official marketplace `bootstrap` adds from it.
const ANTHROPICS_OWNER = "anthropics";
const OFFICIAL_NAME = "claude-plugins-official";

/**
 * Publishes the marketplace `name` at `sites` as a github source that offers
 * no plugin, served by the git host as `<owner>/<name>`. It fails when its work
 * tree or its repository exists already.
 */
export async function publishOwnerMarketplace(
  sites: PublicationSites,
  name: string,
  owner: string,
): Promise<GitPublication> {
  const { gitHost } = sites;
  const root = path.join(sites.marketplacesRoot, name);
  const manifestPath = path.join(root, ".claude-plugin", "marketplace.json");
  const bareRepository = gitHost.repositoryPath(name, owner);
  await requireAbsent(root, name);
  await requireAbsent(bareRepository, `${owner}/${name}`);
  await writeMarketplace(root, name, [], manifestPath);
  await publishGitRepository(root, bareRepository, gitHost.gitHome);
  return {
    kind: "github",
    root,
    source: gitHost.repositoryShorthand(name, owner),
    manifestPath,
    owner,
    repository: name,
    bareRepository,
    gitHome: gitHost.gitHome,
  };
}

/**
 * Publishes the marketplace `name` as `publishOwnerMarketplace` does, for the
 * owner `anthropics`, so it may declare a name Claude Code reserves for that
 * organization.
 */
export function publishAnthropicsMarketplace(
  sites: PublicationSites,
  name: string,
): Promise<GitPublication> {
  return publishOwnerMarketplace(sites, name, ANTHROPICS_OWNER);
}

/**
 * Publishes the official marketplace `name` as `publishAnthropicsMarketplace`
 * does, served as `anthropics/claude-plugins-official`. It refuses any name
 * other than the one the official manifest declares.
 */
export async function publishOfficialMarketplace(
  sites: PublicationSites,
  name: string,
): Promise<GitPublication> {
  if (name !== OFFICIAL_NAME) {
    throw new Error(`the official marketplace is named ${OFFICIAL_NAME}, not ${name}`);
  }

  return publishAnthropicsMarketplace(sites, name);
}

/** Publishes a file source outside the conventional manifest directory. */
export async function publishExternalMarketplace(
  marketplacesRoot: string,
  name: string,
): Promise<PublishedMarketplace> {
  const root = path.join(marketplacesRoot, name);
  const manifestPath = path.join(root, "catalog", "marketplace.json");
  await writeMarketplace(root, name, [], manifestPath);
  return { kind: "file", root, source: manifestPath, manifestPath };
}

/** Publishes new offers at the recorded source without moving its manifest. */
export async function republishMarketplace(
  published: PublishedMarketplace,
  name: string,
  plugins: readonly OfferedPlugin[],
): Promise<void> {
  await changePublication(published, () =>
    writeMarketplace(published.root, name, plugins, published.manifestPath),
  );
}

/** Rewrites the exact published manifest with the supplied JSON text. */
export async function rewritePublishedManifest(
  published: PublishedMarketplace,
  text: string,
): Promise<void> {
  await changePublication(published, () => writeManifestText(published.manifestPath, text));
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// The published manifest and its `plugins` array. Fails when the manifest
// has no such array.
async function readPublishedEntries(
  published: PublishedMarketplace,
): Promise<{ readonly manifest: object; readonly entries: readonly unknown[] }> {
  const manifest: unknown = JSON.parse(await readFile(published.manifestPath, "utf8"));
  const entries: unknown = isRecord(manifest) ? manifest.plugins : undefined;
  if (!isRecord(manifest) || !Array.isArray(entries)) {
    throw new Error(`the manifest ${published.manifestPath} has no plugins array`);
  }

  return { manifest, entries };
}

/**
 * Sets the field `key` of the marketplace entry of `plugin` to `value`, as
 * written, rewrites the published manifest, and reads the field back. Every
 * other field of the entry stays. Fails when the manifest offers no plugin of
 * that name.
 */
export async function setPublishedEntryField(
  published: PublishedMarketplace,
  plugin: string,
  key: string,
  value: unknown,
): Promise<void> {
  const isPlugin = (entry: unknown): entry is Readonly<Record<string, unknown>> =>
    isRecord(entry) && entry.name === plugin;
  const { manifest, entries } = await readPublishedEntries(published);
  if (!entries.some(isPlugin)) {
    throw new Error(`the manifest ${published.manifestPath} offers no plugin "${plugin}"`);
  }

  const plugins = entries.map((entry) => (isPlugin(entry) ? { ...entry, [key]: value } : entry));
  await rewritePublishedManifest(
    published,
    `${JSON.stringify({ ...manifest, plugins }, null, 2)}\n`,
  );
  const written = (await readPublishedEntries(published)).entries.find(isPlugin);
  assert.deepStrictEqual(written?.[key], value);
}

function ownedTarget(published: PublishedMarketplace, target: string): string {
  const root = path.resolve(published.root);
  const resolved = path.resolve(target);
  const relative = path.relative(root, resolved);
  if (
    root === path.parse(root).root ||
    relative === ".." ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    throw new Error(`refusing to change ${resolved} outside the published root ${root}`);
  }

  return resolved;
}

/**
 * Removes only the directory, exact manifest, or bare repository recorded for
 * this publication. Once a git publication's bare repository is gone, the git
 * host answers a clone or fetch of it with 404. A git-folder publication loses
 * its folder, its `.git` included. A hosted publication refuses.
 */
export async function removePublishedSource(published: PublishedMarketplace): Promise<void> {
  switch (published.kind) {
    case "dir":
    case "git-folder":
      await rm(ownedTarget(published, published.root), { recursive: true });
      return;
    case "file":
      await rm(ownedTarget(published, published.manifestPath));
      return;
    case "url":
    case "github":
      await rm(published.bareRepository, { recursive: true });
      return;
    case "hosted":
      throw new Error(
        "a served catalog has no source directory to remove; arm the git host instead",
      );
  }
}

/** Writes a visibly different conventional manifest beside an external file source. */
export async function publishConventionalDecoy(
  published: PublishedMarketplace,
  name: string,
): Promise<void> {
  if (published.kind !== "file") {
    throw new Error(`a ${published.kind} publication cannot have a file-source decoy`);
  }

  const conventionalPath = ownedTarget(
    published,
    path.join(published.root, ".claude-plugin", "marketplace.json"),
  );
  if (conventionalPath === path.resolve(published.manifestPath)) {
    throw new Error("the published manifest is already the conventional manifest");
  }

  await writeMarketplace(published.root, `${name}-decoy`, [], conventionalPath);
}

/**
 * Breaks the manifest of the marketplace `name` in the directory `published`
 * records, with `problem`: JSON that does not parse, or JSON that breaks the
 * manifest schema (ADD-07).
 */
export async function invalidateManifest(
  name: string,
  published: PublishedMarketplace,
  problem: ManifestProblem,
): Promise<void> {
  await changePublication(published, () => MANIFEST_WRITERS[problem](published.manifestPath, name));
}

// Whether git commits the files of `published`: a url, github, or git-folder publication.
function isGitRepository(published: PublishedMarketplace): boolean {
  return published.kind === "url" || published.kind === "github" || published.kind === "git-folder";
}

/**
 * Takes away every permission on the manifest of a local publication, so
 * reading it fails with EACCES. Git stores no file mode that denies reading,
 * so a git publication refuses, and so does a hosted one, whose manifest the
 * git host serves from memory.
 */
export async function makeManifestUnreadable(published: PublishedMarketplace): Promise<void> {
  if (isGitRepository(published)) {
    throw new Error("a git repository cannot hold a file nobody may read");
  }

  if (published.kind === "hosted") {
    throw new Error("a served catalog cannot hold a file nobody may read");
  }

  await chmod(published.manifestPath, 0o000);
}

/**
 * Adds a file nobody may read to the skill of the published plugin `plugin`,
 * and returns its path. Pi reads the plugin's manifest and dependencies as
 * usual, then fails to copy the skill when it stages the update. Only a local
 * publication can hold such a file: git stores no file mode that denies
 * reading.
 */
export async function publishUnreadableSkillFile(
  published: PublishedMarketplace,
  plugin: string,
): Promise<string> {
  const file = unreadableSkillFile(published, plugin);
  await writeFile(file, "Unreadable.\n", { mode: 0o000 });
  return file;
}

/**
 * Adds a command nobody may read to the published plugin `plugin`, and
 * returns its path. Pi reads the plugin's manifest and dependencies as usual,
 * then fails to read the command when it stages the update. Only a local
 * publication can hold such a file: git stores no file mode that denies
 * reading.
 */
export async function publishUnreadableCommandFile(
  published: PublishedMarketplace,
  plugin: string,
): Promise<string> {
  if (isGitRepository(published)) {
    throw new Error("a git repository cannot hold a file nobody may read");
  }

  const file = ownedTarget(
    published,
    path.join(published.root, "plugins", plugin, "commands", "notes.md"),
  );
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, "Unreadable.\n", { mode: 0o000, flag: "wx" });
  return file;
}

/**
 * Lets everyone read the file `publishUnreadableSkillFile` left in the plugin
 * `plugin` again, and returns its path.
 */
export async function restoreUnreadableSkillFile(
  published: PublishedMarketplace,
  plugin: string,
): Promise<string> {
  const file = unreadableSkillFile(published, plugin);
  await chmod(file, 0o644);
  return file;
}

/**
 * Copies the skill directory that holds the file `publishUnreadableSkillFile`
 * left in `plugin` into a new directory under `scratch`, as Pi stages a skill,
 * and returns the error the copy fails with. Each quoted path in its message
 * is cut to its last segment, as Pi shows a cause, so the message reads as
 * Pi reports the failed copy on this Node.
 */
export async function unreadableSkillCopyError(
  published: PublishedMarketplace,
  plugin: string,
  scratch: string,
): Promise<NodeJS.ErrnoException> {
  const skillDir = path.dirname(unreadableSkillFile(published, plugin));
  const error = await copySkill(skillDir, scratch).then(
    () => assert.fail(`copying ${skillDir} did not fail`),
    (reason: unknown) => reason as NodeJS.ErrnoException,
  );
  error.message = cutQuotedPaths(error.message);
  return error;
}

// Copies `skillDir` into `scratch` with the options Pi stages a skill with,
// and returns the copy's path.
async function copySkill(skillDir: string, scratch: string): Promise<string> {
  const copy = path.join(scratch, path.basename(skillDir));
  await cp(skillDir, copy, {
    recursive: true,
    dereference: false,
    verbatimSymlinks: true,
    errorOnExist: true,
    force: false,
  });
  return copy;
}

// The skill file of `plugin` that `publishUnreadableSkillFile` writes.
function unreadableSkillFile(published: PublishedMarketplace, plugin: string): string {
  switch (published.kind) {
    case "dir":
    case "file":
      return ownedTarget(
        published,
        path.join(published.root, "plugins", plugin, "skills", `${plugin}-skill`, "notes.md"),
      );
    case "url":
    case "github":
    case "git-folder":
      throw new Error("a git repository cannot hold a file nobody may read");
    case "hosted":
      throw new Error("a served catalog cannot hold a file nobody may read");
  }
}

const READ_ONLY_SKILL_FILE = "data.txt";

/**
 * Adds a read-only directory that holds a file to the skill of the published
 * plugin `plugin`, and returns its path. Pi copies the skill with the mode, so
 * removing an installed copy fails with EACCES when it unlinks the file. The
 * file is not markdown, so staging does not rewrite it. Only a local
 * publication can hold such a directory: git stores no directory mode.
 */
export async function publishReadOnlySkillDirectory(
  published: PublishedMarketplace,
  plugin: string,
): Promise<string> {
  const directory = readOnlySkillDirectory(published, plugin);
  await mkdir(directory);
  await writeFile(path.join(directory, READ_ONLY_SKILL_FILE), "Read-only.\n");
  await chmod(directory, 0o555);
  return directory;
}

/**
 * Copies the skill of `plugin` that holds the directory
 * `publishReadOnlySkillDirectory` left into a new directory under `scratch`,
 * as Pi stages a skill, then removes the copy, as Pi undoes a staged skill,
 * and returns the error the removal fails with. Each quoted path in its
 * message is cut to its last segment, as import and apply show a cause.
 */
export async function readOnlySkillRemovalError(
  published: PublishedMarketplace,
  plugin: string,
  scratch: string,
): Promise<NodeJS.ErrnoException> {
  const copy = await copySkill(path.dirname(readOnlySkillDirectory(published, plugin)), scratch);
  const error = await rm(copy, { recursive: true, force: true }).then(
    () => assert.fail(`removing ${copy} did not fail`),
    (reason: unknown) => reason as NodeJS.ErrnoException,
  );
  error.message = cutQuotedPaths(error.message);
  return error;
}

/**
 * Gives the owner write permission on every directory under `roots`, without
 * following symlinks, so a read-only directory that Pi or a step copied
 * anywhere there can be removed again.
 */
export async function restoreDirectoryWrites(roots: readonly string[]): Promise<void> {
  await Promise.all(roots.map((root) => addOwnerWrite(root)));
}

async function addOwnerWrite(directory: string): Promise<void> {
  const { mode } = await stat(directory);
  await chmod(directory, mode | 0o200);
  const entries = await readdir(directory, { withFileTypes: true });
  await Promise.all(
    entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => addOwnerWrite(path.join(directory, entry.name))),
  );
}

// The directory of the skill of `plugin` that `publishReadOnlySkillDirectory`
// makes read-only.
function readOnlySkillDirectory(published: PublishedMarketplace, plugin: string): string {
  switch (published.kind) {
    case "dir":
    case "file":
      return ownedTarget(
        published,
        path.join(published.root, "plugins", plugin, "skills", `${plugin}-skill`, "read-only"),
      );
    case "url":
    case "github":
    case "git-folder":
      throw new Error("a git repository cannot hold a read-only directory");
    case "hosted":
      throw new Error("a served catalog cannot hold a read-only directory");
  }
}

/**
 * Deletes the directory of the published plugin `plugin`, which must exist,
 * as a marketplace does when it stops shipping a plugin. A git publication
 * commits and pushes the deletion.
 */
export async function removePublishedPlugin(
  published: PublishedMarketplace,
  plugin: string,
): Promise<void> {
  const target = ownedTarget(published, path.join(published.root, "plugins", plugin));
  await changePublication(published, () => rm(target, { recursive: true }));
}

/**
 * Deletes the `.claude-plugin/plugin.json` of the published plugin `plugin`,
 * which must exist, and returns its path (D-CF6-01). The marketplace entry
 * then acts as the plugin's manifest. Only a `dir` or `file` publication can
 * lose the file, because a git or hosted one would need a new revision.
 */
export async function removePublishedPluginManifest(
  published: PublishedMarketplace,
  plugin: string,
): Promise<string> {
  if (published.kind !== "dir" && published.kind !== "file") {
    throw new Error(`a ${published.kind} publication cannot lose a plugin manifest`);
  }

  const root = path.resolve(published.root);
  const file = path.resolve(root, "plugins", plugin, ".claude-plugin", "plugin.json");
  const relative = path.relative(root, file);
  if (relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error(`refusing to remove ${file} outside the published root ${root}`);
  }

  await rm(file);
  return file;
}

/**
 * Writes `content` to `file` inside the published plugin `plugin`, which must
 * not hold that file yet, and creates the directories above it. It refuses a
 * path outside the publication, and a git publication commits and pushes the
 * new file.
 */
export async function writePublishedPluginFile(
  published: PublishedMarketplace,
  plugin: string,
  file: string,
  content: string | Uint8Array,
): Promise<string> {
  const target = ownedTarget(published, path.join(published.root, "plugins", plugin, file));
  await changePublication(published, async () => {
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content, { flag: "wx" });
  });
  return target;
}

/**
 * Makes `file` inside the published plugin `plugin` a symbolic link whose
 * text is `target`, and returns the path of the link. Only a `dir`
 * publication takes it, so the plugin is read in place with the link as
 * written. It refuses a link path outside the plugin; the target may point
 * anywhere.
 */
export async function linkPublishedPluginFile(
  published: PublishedMarketplace,
  plugin: string,
  file: string,
  target: string,
): Promise<string> {
  if (published.kind !== "dir") {
    throw new Error(`a ${published.kind} publication cannot hold a plugin file link`);
  }

  const pluginRoot = path.resolve(published.root, "plugins", plugin);
  const link = path.resolve(pluginRoot, file);
  const relative = path.relative(pluginRoot, link);
  if (relative === "" || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`refusing to link ${link} outside the plugin ${pluginRoot}`);
  }

  await mkdir(path.dirname(link), { recursive: true });
  await symlink(target, link);
  return link;
}

/**
 * Writes every text of `files`, by its path inside the published plugin
 * `plugin`, and creates the directories above it. Unlike
 * `writePublishedPluginFile`, it replaces a file that exists, so a later
 * revision may replace the files. It refuses a path outside the publication,
 * and a git publication commits and pushes all the files as one change.
 */
export async function writePublishedPluginFiles(
  published: PublishedMarketplace,
  plugin: string,
  files: Readonly<Record<string, string>>,
): Promise<void> {
  await writePublishedMarketplaceFiles(
    published,
    Object.fromEntries(
      Object.entries(files).map(([file, text]) => [path.join("plugins", plugin, file), text]),
    ),
  );
}

/**
 * Writes every text of `files`, by its path inside the published marketplace
 * root, as `writePublishedPluginFiles` does inside one plugin. A marketplace
 * entry whose source is the marketplace root keeps its skills there, such as
 * `skills/<name>/SKILL.md`.
 */
export async function writePublishedMarketplaceFiles(
  published: PublishedMarketplace,
  files: Readonly<Record<string, string>>,
): Promise<void> {
  const targets = Object.entries(files).map(
    ([file, text]) => [ownedTarget(published, path.join(published.root, file)), text] as const,
  );
  await changePublication(published, async () => {
    await Promise.all(
      targets.map(async ([target, text]) => {
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, text);
      }),
    );
  });
}

/**
 * Gives the published plugin `plugin` an output style and returns the path
 * of its file. A plugin's `output-styles` directory holds its output styles,
 * a component Pi does not support, so the plugin becomes partially
 * available.
 */
export async function publishOutputStyle(
  published: PublishedMarketplace,
  plugin: string,
): Promise<string> {
  return writePublishedPluginFile(
    published,
    plugin,
    path.join("output-styles", `${plugin}-style.md`),
    [
      "---",
      `name: ${plugin}-style`,
      `description: An output style of ${plugin}.`,
      "---",
      "",
      "Answer in short sentences.",
      "",
    ].join("\n"),
  );
}

/**
 * Moves the manifest of the published plugin `plugin` to the file `target`,
 * which lies outside the publication, makes its `.claude-plugin/plugin.json`
 * an absolute link to that file, and returns the path of the link. The
 * manifest keeps what it declared. A git publication commits and pushes the
 * link.
 */
export async function linkPublishedManifest(
  published: PublishedMarketplace,
  plugin: string,
  target: string,
): Promise<string> {
  const manifest = ownedTarget(
    published,
    path.join(published.root, "plugins", plugin, ".claude-plugin", "plugin.json"),
  );
  await changePublication(published, async () => {
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, await readFile(manifest));
    await rm(manifest);
    await symlink(target, manifest);
  });
  return manifest;
}

/**
 * Gives the skill of the published plugin `plugin` a file that is a relative
 * symbolic link to another file of the skill, as `writeLinkedSkillFile`
 * writes them, and returns the path of the link. A git publication commits
 * the link as a link and pushes it, so a clone holds a link wherever git
 * writes links (D-SG-11, SG-MIG-01).
 */
export async function linkPublishedSkillFile(
  published: PublishedMarketplace,
  plugin: string,
): Promise<string> {
  const pluginRoot = ownedTarget(published, path.join(published.root, "plugins", plugin));
  let link = "";
  await changePublication(published, async () => {
    link = await writeLinkedSkillFile(pluginRoot, plugin);
  });
  return link;
}

/**
 * Gives the published plugin `plugin` the agent `agent` and returns the path
 * of its file. The agent converts to a Pi agent, which an install writes to
 * the scope's shared `agents/` directory as
 * `pi-claude-marketplace-<plugin>-<agent>.md`.
 */
export async function publishAgent(
  published: PublishedMarketplace,
  plugin: string,
  agent: string,
): Promise<string> {
  return writePublishedPluginFile(
    published,
    plugin,
    path.join("agents", `${agent}.md`),
    [
      "---",
      `name: ${agent}`,
      `description: An agent of ${plugin}.`,
      "tools: Read, Grep",
      "---",
      "",
      "Read the files you are asked about.",
      "",
    ].join("\n"),
  );
}

/**
 * Deletes the `output-styles` directory of the published plugin `plugin`,
 * which must exist, and returns its path. Re-offering a plugin keeps the files
 * its directory already holds, so this is how a new version stops shipping
 * the output style an earlier one had. A git publication commits and pushes
 * the deletion.
 */
export async function removePublishedOutputStyle(
  published: PublishedMarketplace,
  plugin: string,
): Promise<string> {
  const target = ownedTarget(
    published,
    path.join(published.root, "plugins", plugin, "output-styles"),
  );
  await changePublication(published, () => rm(target, { recursive: true }));
  return target;
}

/**
 * Lets the plugins of the marketplace `published` records depend on plugins of
 * the marketplace `target`.
 */
export async function allowDependenciesOn(
  published: PublishedMarketplace,
  target: string,
): Promise<void> {
  await changePublication(published, () =>
    writeDependencyAllowance(published.manifestPath, target),
  );
}

/** Sets the description of the marketplace `published` records. */
export async function describeMarketplace(
  published: PublishedMarketplace,
  description: string,
): Promise<void> {
  await changePublication(published, () =>
    writeMarketplaceDescription(published.manifestPath, description),
  );
}

/**
 * Sets the description of the manifest on the branch `branch` of the git
 * marketplace `published` records, leaving `main` as it is (D-02). A local,
 * hosted, or git-folder publication has no branch: a folder added by its path
 * has no branch to add.
 */
export async function describeMarketplaceBranch(
  published: PublishedMarketplace,
  branch: string,
  description: string,
): Promise<void> {
  switch (published.kind) {
    case "dir":
    case "file":
    case "hosted":
    case "git-folder":
      throw new Error(`a ${published.kind} publication has no branch`);
    case "url":
    case "github":
      await pushGitBranch(published.root, published.gitHome, branch, () =>
        writeMarketplaceDescription(published.manifestPath, description),
      );
      return;
  }
}

/** Returns `published` as a git publication, throwing for a local or hosted one. */
function requireGitPublication(published: PublishedMarketplace, what: string): GitPublication {
  if (published.kind !== "url" && published.kind !== "github") {
    throw new Error(`a ${published.kind} publication has no ${what}`);
  }

  return published;
}

/**
 * Makes the branch `branch` the default branch of the git marketplace
 * `published` records: the `HEAD` its bare repository advertises, as a
 * maintainer who renames or replaces the default branch (D-SG-10). Returns
 * the branch `HEAD` names afterwards.
 */
export async function setDefaultBranch(
  published: PublishedMarketplace,
  branch: string,
): Promise<string> {
  const { bareRepository, gitHome } = requireGitPublication(published, "default branch");
  await runGit(bareRepository, gitHome, "rev-parse", "--verify", "--quiet", `refs/heads/${branch}`);
  await runGit(bareRepository, gitHome, "symbolic-ref", "HEAD", `refs/heads/${branch}`);
  return runGit(bareRepository, gitHome, "symbolic-ref", "--short", "HEAD");
}

/**
 * Points the tag `tag` of the git marketplace `published` records at a new
 * commit, started from `main`, whose manifest has the description
 * `description`, and pushes the tag alone with force, as a maintainer who
 * moves a release tag (D-SG-10). A tag that does not exist yet is created.
 * `main` keeps its commit. Returns the commit the tag names in the work tree
 * and the one it names in the bare repository the git host serves.
 */
export async function describeMarketplaceTag(
  published: PublishedMarketplace,
  tag: string,
  description: string,
): Promise<{ readonly local: string; readonly served: string }> {
  const { root, gitHome, manifestPath, bareRepository } = requireGitPublication(published, "tag");
  const branch = `tag-${tag}`;
  await runGit(root, gitHome, "checkout", "-q", "-B", branch, "main");
  await writeMarketplaceDescription(manifestPath, description);
  await runGit(root, gitHome, "add", "-A");
  await runGit(root, gitHome, "commit", "-q", "--allow-empty", "-m", `publish ${tag}`);
  await runGit(root, gitHome, "tag", "-f", tag);
  await runGit(root, gitHome, "push", "-q", "--force", "origin", `refs/tags/${tag}`);
  await runGit(root, gitHome, "checkout", "-q", "-f", "main");
  await runGit(root, gitHome, "branch", "-q", "-D", branch);
  return {
    local: await runGit(root, gitHome, "rev-parse", `refs/tags/${tag}^{commit}`),
    served: await runGit(bareRepository, gitHome, "rev-parse", `refs/tags/${tag}^{commit}`),
  };
}

/**
 * Tags the current commit of the marketplace `published` records as `tag` and
 * returns that commit. A url or github publication pushes the tag alone to its
 * bare repository; a git-folder publication keeps it in its folder, which Pi
 * reads the tags of (TAGS-01). A dir, file, or hosted publication has no
 * commit to tag.
 */
export async function tagPublishedCommit(
  published: PublishedMarketplace,
  tag: string,
): Promise<string> {
  switch (published.kind) {
    case "url":
    case "github":
      return confirmTag(
        published.bareRepository,
        published.gitHome,
        tag,
        await pushGitTag(published.root, published.gitHome, tag),
      );
    case "git-folder":
      return confirmTag(
        published.root,
        published.gitHome,
        tag,
        await tagGitCommit(published.root, published.gitHome, tag),
      );
    case "dir":
    case "file":
    case "hosted":
      throw new Error(`a ${published.kind} publication has no commit to tag`);
  }
}

// Asserts that `tag` names `commit` in `repository`, and returns `commit`.
async function confirmTag(
  repository: string,
  home: string,
  tag: string,
  commit: string,
): Promise<string> {
  assert.strictEqual(await runGit(repository, home, "rev-parse", `${tag}^{commit}`), commit);
  return commit;
}
