// shared/own-model-switch.ts
//
// D-RG7-05: the mark of a model switch that this extension makes. Pi runs its
// `model_select` handlers inside `setModel`, so a handler asks the mark whether
// the switch is the extension's own. The mark holds the target model and not a
// flag, so a switch to another model that the user makes at the same moment is
// not taken for an own switch. One mark exists for each load of the extension,
// made by the factory and passed to each reader.

/** The mark of the extension's own model switches, which compares a model by provider and id. */
export interface OwnModelSwitches {
  /** Marks a switch to `model` as the extension's own, in place of any held target. */
  readonly begin: (model: { readonly provider: string; readonly id: string }) => void;
  /** Clears the held target. */
  readonly end: () => void;
  /** Whether a switch to `model` is the extension's own. */
  readonly isOwn: (model: { readonly provider: string; readonly id: string }) => boolean;
}

/** Creates a mark that holds no target. */
export function createOwnModelSwitches(): OwnModelSwitches {
  let target: { readonly provider: string; readonly id: string } | undefined;
  return {
    begin: (model) => {
      target = model;
    },
    end: () => {
      target = undefined;
    },
    isOwn: (model) => target?.provider === model.provider && target.id === model.id,
  };
}
