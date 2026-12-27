// bridges/hooks/model-resume.ts
//
// Decides whether a resumed session runs the PostModelSwitch hooks with
// source `resume` (HEVT-01, D-RG3-04). Claude Code runs them on a resume only
// when the restored model differs from the model that a fresh start uses.
//
// Pi emits no `model_select` when it restores a session's model, and it loads
// every extension again at a session switch, so nothing here remembers the
// model of the session before. The check reads what Pi already loaded: the
// session branch, the current model, the settings default, the scoped
// models, and the model registry. It keeps no state.
//
// The restored model is the branch's selection, as Pi restores it: the last
// `model_change` entry, else the model of the last assistant message. It
// counts only when it is the current model, because a `--model` flag or a
// model without auth starts Pi on another one. The fresh model follows Pi's
// startup: with scoped models, the scoped model that the settings name, else
// the first scoped model; without them, the settings default when Pi has
// auth for it. When Pi starts on a provider default instead, the fresh model
// is unknown and no hook runs.

import type { ExtensionContext } from "../../platform/pi-api.ts";

/** A model, named by its provider and id. */
export interface ModelKey {
  readonly provider: string;
  readonly id: string;
}

/** What the resume check reads of Pi's model registry. */
export interface ModelLookup {
  find(provider: string, id: string): ModelKey | undefined;
  hasConfiguredAuth(model: ModelKey): boolean;
}

/** What Pi loaded when the resumed session started. */
export interface ResumeView {
  readonly branch: ReturnType<ExtensionContext["sessionManager"]["getBranch"]>;
  readonly current: ModelKey | undefined;
  readonly settings: { readonly defaultProvider?: string; readonly defaultModel?: string };
  readonly scoped: readonly ModelKey[];
  readonly registry: ModelLookup;
}

/** The two models of a resume switch. */
export interface ResumedSwitch {
  readonly from: ModelKey;
  readonly to: ModelKey;
}

/** Whether `left` and `right` name one model. */
export function sameModel(left: ModelKey, right: ModelKey): boolean {
  return left.provider === right.provider && left.id === right.id;
}

function entrySelection(entry: ResumeView["branch"][number]): ModelKey | undefined {
  if (entry.type === "model_change") {
    return { provider: entry.provider, id: entry.modelId };
  }

  if (entry.type === "message" && entry.message.role === "assistant") {
    return { provider: entry.message.provider, id: entry.message.model };
  }

  return undefined;
}

function branchSelection(branch: ResumeView["branch"]): ModelKey | undefined {
  for (const entry of [...branch].reverse()) {
    const selection = entrySelection(entry);
    if (selection !== undefined) {
      return selection;
    }
  }

  return undefined;
}

function freshModel(view: ResumeView): ModelKey | undefined {
  const { defaultProvider, defaultModel } = view.settings;
  const [firstScoped] = view.scoped;
  if (firstScoped !== undefined) {
    return (
      view.scoped.find(({ provider, id }) => provider === defaultProvider && id === defaultModel) ??
      firstScoped
    );
  }

  if (defaultProvider === undefined || defaultModel === undefined) {
    return undefined;
  }

  const saved = view.registry.find(defaultProvider, defaultModel);
  return saved !== undefined && view.registry.hasConfiguredAuth(saved) ? saved : undefined;
}

/**
 * The models of the PostModelSwitch run that a resumed session starts, or
 * nothing when the session runs none (HEVT-01, D-RG3-04).
 */
export function resumedModelSwitch(view: ResumeView): ResumedSwitch | undefined {
  const { current } = view;
  const selection = branchSelection(view.branch);
  if (current === undefined || selection === undefined || !sameModel(selection, current)) {
    return undefined;
  }

  const fresh = freshModel(view);
  return fresh === undefined || sameModel(fresh, current)
    ? undefined
    : { from: fresh, to: current };
}
