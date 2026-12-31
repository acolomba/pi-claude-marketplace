import type { PreparedMcpBundle } from "../shared/types.ts";
import type {
  DroppedHook,
  HooksConfig,
  MatcherMismatchedHook,
  MismatchedHook,
} from "./components/hooks.ts";
import type { ManifestBoundary } from "./manifest-containment.ts";
import type { DroppedMcpServer } from "./mcp-server-features.ts";
import type { PluginDisplay } from "./plugin-display.ts";
import type {
  GitHubSource,
  GitSubdirSource,
  PathSource,
  SnapshotSource,
  UrlSource,
} from "./source.ts";
import type { UserConfigSchema } from "./user-config.ts";
import type Type from "typebox";

// D-CF3-03: the fields every command map entry may carry beside its body.
// `origin` says which manifest declared the map: `plugin.json` or the
// marketplace entry (D-CF3-04).
interface CommandMapEntryFields {
  key: Type.TString;
  description: Type.TOptional<Type.TString>;
  argumentHint: Type.TOptional<Type.TString>;
  model: Type.TOptional<Type.TString>;
  origin: Type.TUnion<[Type.TLiteral<"manifest">, Type.TLiteral<"entry">]>;
}

// TypeBox requires a mapped property record; an interface has no implicit index signature.
type CommandMapEntryProperties = {
  [Field in keyof CommandMapEntryFields]: CommandMapEntryFields[Field];
};

// D-CF3-03: an entry sets exactly one of `source` (a contained path relative
// to the plugin root) and `content` (the inline command file).
type CommandMapEntrySchema = Type.TUnion<
  [
    Type.TObject<CommandMapEntryProperties & { source: Type.TString }>,
    Type.TObject<CommandMapEntryProperties & { content: Type.TString }>,
  ]
>;

type ComponentPathsSchema = Type.TObject<{
  skills: Type.TArray<Type.TString>;
  commands: Type.TArray<Type.TString>;
  agents: Type.TArray<Type.TString>;
  workflows: Type.TArray<Type.TString>;
  // D-CF3-03: present only when a manifest declares `commands` as an object map.
  commandMap: Type.TOptional<Type.TArray<CommandMapEntrySchema>>;
}>;

type McpServersFieldSchema = ReturnType<typeof Type.Record<Type.TString, Type.TUnknown>>;

type DroppedHookSchema = Type.TUnion<
  [
    Type.TObject<{ kind: Type.TLiteral<"event">; event: Type.TString }>,
    Type.TObject<{
      kind: Type.TLiteral<"group">;
      event: Type.TString;
      matcher: Type.TString;
      cond: Type.TUnion<
        [
          Type.TLiteral<"regex">,
          Type.TLiteral<"unmapped-tool">,
          Type.TLiteral<"no-matcher-support">,
          Type.TLiteral<"closed-set">,
        ]
      >;
    }>,
    Type.TObject<{
      kind: Type.TLiteral<"handler">;
      event: Type.TString;
      matcher: Type.TString;
      handlerType: Type.TString;
    }>,
  ]
>;

type AssertTrue<T extends true> = T;

type DroppedHookDriftCheck = AssertTrue<
  DroppedHook extends Type.Static<DroppedHookSchema>
    ? Type.Static<DroppedHookSchema>["kind"] extends DroppedHook["kind"]
      ? true
      : false
    : false
>;

type DroppedHookArmKeysMatch<K extends DroppedHook["kind"]> = [
  keyof Extract<DroppedHook, { kind: K }>,
] extends [keyof Extract<Type.Static<DroppedHookSchema>, { kind: K }>]
  ? [keyof Extract<Type.Static<DroppedHookSchema>, { kind: K }>] extends [
      keyof Extract<DroppedHook, { kind: K }>,
    ]
    ? true
    : false
  : false;

type DroppedHookArmKeysDrift =
  DroppedHookArmKeysMatch<"event"> extends true
    ? DroppedHookArmKeysMatch<"group"> extends true
      ? DroppedHookArmKeysMatch<"handler"> extends true
        ? true
        : never
      : never
    : never;

type DroppedHookArmKeysCheck = AssertTrue<[true] extends [DroppedHookArmKeysDrift] ? true : false>;

type MismatchedHookSchema = Type.TObject<{
  event: Type.TString;
  matcher: Type.TString;
  handlerType: Type.TString;
}>;

type MismatchedHookDriftCheck = AssertTrue<
  MismatchedHook extends Type.Static<MismatchedHookSchema> ? true : false
>;

type MismatchedHookKeysCheck = AssertTrue<
  [keyof MismatchedHook] extends [keyof Type.Static<MismatchedHookSchema>]
    ? [keyof Type.Static<MismatchedHookSchema>] extends [keyof MismatchedHook]
      ? true
      : false
    : false
>;

type MatcherMismatchedHookSchema = Type.TObject<{
  event: Type.TString;
  matcher: Type.TString;
}>;

type MatcherMismatchedHookDriftCheck = AssertTrue<
  MatcherMismatchedHook extends Type.Static<MatcherMismatchedHookSchema> ? true : false
>;

type MatcherMismatchedHookKeysCheck = AssertTrue<
  [keyof MatcherMismatchedHook] extends [keyof Type.Static<MatcherMismatchedHookSchema>]
    ? [keyof Type.Static<MatcherMismatchedHookSchema>] extends [keyof MatcherMismatchedHook]
      ? true
      : false
    : false
>;

type DroppedMcpServerSchema = Type.TObject<{
  server: Type.TString;
  feature: Type.TUnion<
    [
      Type.TLiteral<"ws">,
      Type.TLiteral<"sse">,
      Type.TLiteral<"sse-ide">,
      Type.TLiteral<"ws-ide">,
      Type.TLiteral<"sdk">,
      Type.TLiteral<"claudeai-proxy">,
      Type.TLiteral<"headersHelper">,
      Type.TLiteral<"command ~">,
      Type.TLiteral<"args ~">,
      Type.TLiteral<"bareElicitationCapability">,
    ]
  >;
}>;

type DroppedMcpServerDriftCheck = AssertTrue<
  DroppedMcpServer extends Type.Static<DroppedMcpServerSchema>
    ? Type.Static<DroppedMcpServerSchema> extends DroppedMcpServer
      ? true
      : false
    : false
>;

type DroppedMcpServerKeysCheck = AssertTrue<
  [keyof DroppedMcpServer] extends [keyof Type.Static<DroppedMcpServerSchema>]
    ? [keyof Type.Static<DroppedMcpServerSchema>] extends [keyof DroppedMcpServer]
      ? true
      : false
    : false
>;

interface MaterializableFields {
  installable: Type.TLiteral<true>;
  name: Type.TString;
  manifestName: Type.TOptional<Type.TString>;
  pluginRoot: Type.TString;
  boundary: Type.TOptional<Type.TUnsafe<ManifestBoundary>>;
  supported: Type.TArray<Type.TString>;
  unsupported: Type.TArray<Type.TString>;
  notes: Type.TArray<Type.TString>;
  componentPaths: ComponentPathsSchema;
  // D-CF1-06: kinds whose existing conventional folder a declaration leaves unread.
  shadowedFolders: Type.TOptional<
    Type.TArray<
      Type.TUnion<
        [
          Type.TLiteral<"skills">,
          Type.TLiteral<"commands">,
          Type.TLiteral<"agents">,
          Type.TLiteral<"workflows">,
        ]
      >
    >
  >;
  // D-PG4-01: the listed skills paths of a root-source entry that do not load,
  // each with the cause Claude Code reports. A traversal is kept as
  // written; a missing or file path is relative to the plugin root.
  refusedListedSkillPaths: Type.TOptional<
    Type.TArray<
      Type.TObject<{
        path: Type.TString;
        cause: Type.TUnion<
          [Type.TLiteral<"traversal">, Type.TLiteral<"missing">, Type.TLiteral<"file">]
        >;
      }>
    >
  >;
  // MSEL-04: the subset pi-mcp-adapter supports, which the mcp phase stages
  // under every MCP implementation.
  mcpServers: McpServersFieldSchema;
  // MREC-01 / D-CF6-01: every non-malformed merged server in merge order,
  // supported or blocked, as declared before plugin-variable substitution.
  declaredMcpServers: McpServersFieldSchema;
  // MREC-01: a `.mcpb` or `.dxt` bundle reference was read; no declared
  // server stands for it.
  mcpBundle: Type.TOptional<Type.TLiteral<true>>;
  // HSRC-01 / HSRC-05: the supported subset of the composed hooks of every
  // source, present when it holds at least one event. It is staged, never
  // saved in the installation record.
  hooksValue: Type.TOptional<Type.TUnsafe<HooksConfig>>;
  // Plugin and skill hooks can commit separately. Neither counts as a fork. The
  // skill flag also covers a tool matcher that names only `Agent` or `Task`.
  agentHook: Type.TOptional<Type.TLiteral<true>>;
  skillAgentHook: Type.TOptional<Type.TLiteral<true>>;
  // D-RG14-04: the plugin's own hooks, and the hooks of its skills, hold an MCP
  // tool hook. `resolutionFor` gives one implementation's verdict on it.
  mcpToolHook: Type.TOptional<Type.TLiteral<true>>;
  skillMcpToolHook: Type.TOptional<Type.TLiteral<true>>;
  // Info reads only the hosts of eligible skill hooks. The record omits this list.
  skillHttpHookHosts: Type.TOptional<Type.TArray<Type.TString>>;
  // HSRC-05: the declared events of a plugin whose composed hooks stage
  // nothing, for the info hooks line. Absent when `hooksValue` is present.
  hooksDeclaredEvents: Type.TOptional<Type.TArray<Type.TString>>;
  // HSRC-02: each file that a manifest path names and that loaded, relative
  // to the plugin root. The stage step checks each again (NFR-10).
  hooksNamedFiles: Type.TOptional<Type.TArray<Type.TString>>;
  // D-CF5-20: the marketplace entry's `hooks` is a path or an array, which is
  // not read, so info explains the forms an entry accepts. Never saved.
  hooksEntryFormRefused: Type.TOptional<Type.TLiteral<true>>;
  orphanRewake: Type.TOptional<Type.TBoolean>;
  droppedHooks: Type.TOptional<
    Type.TArray<
      [DroppedHookDriftCheck, DroppedHookArmKeysCheck] extends [true, true]
        ? DroppedHookSchema
        : never
    >
  >;
  // HTYP-01 / D-RG1-02: the hooks whose type Claude Code does not run on their
  // event, in declaration order, present only when there is at least one.
  hookTypeMismatches: Type.TOptional<
    Type.TArray<
      [MismatchedHookDriftCheck, MismatchedHookKeysCheck] extends [true, true]
        ? MismatchedHookSchema
        : never
    >
  >;
  // HEVT-02 / D-RG3-02 / D-RG9-03: the running hooks under a PostModelSwitch
  // matcher that matches no Claude Code model name or a Notification matcher
  // that cannot match idle_prompt, present only when there is at least one.
  hookMatcherMismatches: Type.TOptional<
    Type.TArray<
      [MatcherMismatchedHookDriftCheck, MatcherMismatchedHookKeysCheck] extends [true, true]
        ? MatcherMismatchedHookSchema
        : never
    >
  >;
  // ANAME-07 / D-P3-01: the servers every MCP implementation blocks, each with
  // its feature, in merge order. `resolutionFor` gives one implementation's list.
  droppedMcpServers: Type.TOptional<
    Type.TArray<
      [DroppedMcpServerDriftCheck, DroppedMcpServerKeysCheck] extends [true, true]
        ? DroppedMcpServerSchema
        : never
    >
  >;
  // D-PG10-23: the parsed option schema as declared, present only when the
  // plugin declares `userConfig`. It holds no value a user typed.
  declaredUserConfig: Type.TOptional<Type.TUnsafe<UserConfigSchema>>;
  defaultEnabled: Type.TBoolean;
  manifestDisplay: Type.TOptional<Type.TUnsafe<PluginDisplay>>;
  // ANAME-06: written on every MCP server entry of the plugin.
  description: Type.TOptional<Type.TString>;
}

// TypeBox requires a mapped property record; an interface has no implicit index signature.
type MaterializableProperties = {
  [Field in keyof MaterializableFields]: MaterializableFields[Field];
};

type ResolvedPluginInstallableSchema = Type.TObject<
  { state: Type.TLiteral<"installable"> } & MaterializableProperties
>;

type ResolvedPluginPartiallyAvailableSchema = Type.TObject<
  { state: Type.TLiteral<"partially-available"> } & MaterializableProperties
>;

type ResolvedPluginUnavailableSchema = Type.TObject<{
  state: Type.TLiteral<"unavailable">;
  manifestDisplay: Type.TOptional<Type.TUnsafe<PluginDisplay>>;
  installable: Type.TLiteral<false>;
  name: Type.TString;
  notes: Type.TArray<Type.TString>;
  // HSRC-05 / D-NSC-01: the declared events of a plugin that no supported
  // component makes installable, for the info hooks line.
  hooksDeclaredEvents: Type.TOptional<Type.TArray<Type.TString>>;
  // HSRC-02 / D-RG2-02 / D-RG2-03: the reason that a hooks source is refused,
  // or Claude Code's reason for conflicting manifests, which info shows as the
  // first note. Never saved.
  refusal: Type.TOptional<Type.TString>;
  // D-CF5-20 / D-NSC-01: the marketplace entry's `hooks` is a path or an
  // array, which is not read, so info explains the forms an entry accepts.
  // Never saved.
  hooksEntryFormRefused: Type.TOptional<Type.TLiteral<true>>;
}>;

/** Type-only schema for the exact three-arm resolver result union. */
type ResolvedPluginSchema = Type.TUnion<
  [
    ResolvedPluginInstallableSchema,
    ResolvedPluginPartiallyAvailableSchema,
    ResolvedPluginUnavailableSchema,
  ]
>;

// fallow-ignore-next-line private-type-leak -- ResolvedPluginSchema is the private TypeBox shape and hook-drift proof behind this public structural contract.
export type ResolvedPlugin = Type.Static<ResolvedPluginSchema>;
export type ResolvedPluginInstallable = Extract<ResolvedPlugin, { state: "installable" }>;
export type ResolvedPluginPartiallyAvailable = Extract<
  ResolvedPlugin,
  { state: "partially-available" }
>;
export type ResolvedPluginUnavailable = Extract<ResolvedPlugin, { state: "unavailable" }>;

/** Resolver results that own a safe materialization root. */
export type MaterializablePlugin = ResolvedPluginInstallable | ResolvedPluginPartiallyAvailable;

/** D-CF3-03: one validated entry of an object-map `commands` declaration. */
export type CommandMapEntry = NonNullable<
  MaterializablePlugin["componentPaths"]["commandMap"]
>[number];

/** D-PG4-01: one listed skills path of a root-source entry that does not load. */
export type RefusedListedSkillPath = NonNullable<
  MaterializablePlugin["refusedListedSkillPaths"]
>[number];

/** Filesystem shape read by the resolver. */
export type StatKind = "file" | "dir" | null;

/** Reads the filesystem shape of one path. */
export type StatKindReader = (path: string) => Promise<StatKind>;

/** Result of resolving a Git-backed plugin root. */
export type GitPluginRootResult =
  | {
      readonly kind: "materialized";
      readonly pluginRoot: string;
      readonly resolvedSha: string;
    }
  | { readonly kind: "not-cached" }
  | { readonly kind: "escapes"; readonly detail: string }
  | { readonly kind: "missing-subdir"; readonly detail: string };

/** Injectable collaborators and root required by plugin resolution. */
export interface ResolveContext {
  /** Only plugin materialization can unpack or download MCP bundles (D-CPL21-01). */
  readonly resolveMcpBundle?:
    ((source: string) => Promise<PreparedMcpBundle | undefined>) | undefined;
  readonly marketplaceRoot: string;
  /**
   * The registered name of the marketplace that lists the plugin: the
   * `<marketplace>` in `<plugin>@<marketplace>`.
   */
  readonly marketplaceName: string;
  /**
   * D-PL5-32: the recorded source of the marketplace that lists the plugin
   * (`MarketplaceRecord.source`). A hosted catalog holds no plugin files, so
   * the resolver refuses every path entry of such a marketplace. Required, so
   * no construction site can silently skip the check.
   */
  readonly marketplaceSource: unknown;
  readonly readFileText?: (path: string) => Promise<string>;
  readonly statKind?: StatKindReader;
  readonly resolveSnapshotPluginRoot?: (source: SnapshotSource) => Promise<string>;
  readonly resolveGitPluginRoot?: (
    source: UrlSource | GitSubdirSource | GitHubSource,
  ) => Promise<GitPluginRootResult>;
  /**
   * D-07-06: materializes a `path` source at a marketplace-tag pin, when one
   * is set. Optional because `list` and `info` construct a `ResolveContext`
   * with neither this nor `pathPluginPin` and must keep resolving an unpinned
   * `path` source under `marketplaceRoot` unchanged.
   */
  readonly resolvePathPluginRoot?: (
    source: PathSource,
    pin: string,
  ) => Promise<GitPluginRootResult>;
  /**
   * The tag oid a constrained `path`-source install pinned on, carried
   * alongside `resolvePathPluginRoot` because the resolver has no notion of a
   * pin on its own.
   */
  readonly pathPluginPin?: string;
}
