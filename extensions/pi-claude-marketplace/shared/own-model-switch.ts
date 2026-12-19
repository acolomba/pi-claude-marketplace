// shared/own-model-switch.ts
//
// D-RG7-05: the mark of a model switch that this extension makes. Pi runs its
// `model_select` handlers inside `setModel`, so a handler asks the mark whether
// the switch is the extension's own. The mark holds the target model and not a
// flag, so a switch to another model that the user makes at the same moment is
// not taken for an own switch. It holds the target of every own switch that
// has not ended, because Pi does not serialize two `setModel` calls, so the
// end of one switch leaves the target of another in place. One mark exists for
// each load of the extension, made by the factory and passed to each reader.

/** The mark of the extension's own model switches, which compares a model by provider and id. */
export interface OwnModelSwitches {
  /** Marks a switch to `model` as the extension's own, beside every target the mark holds. */
  readonly begin: (model: { readonly provider: string; readonly id: string }) => void;
  /** Ends one begun switch to `model`, and leaves the targets of the other switches. */
  readonly end: (model: { readonly provider: string; readonly id: string }) => void;
  /** Whether a switch to `model` is the extension's own. */
  readonly isOwn: (model: { readonly provider: string; readonly id: string }) => boolean;
}

// A model as the mark compares it, by provider and id.
type ModelRef = Parameters<OwnModelSwitches["isOwn"]>[0];

function sameModel(a: ModelRef, b: ModelRef): boolean {
  return a.provider === b.provider && a.id === b.id;
}

/** Creates a mark that holds no target. */
export function createOwnModelSwitches(): OwnModelSwitches {
  const targets: ModelRef[] = [];
  return {
    begin: (model) => {
      targets.push(model);
    },
    end: (model) => {
      const index = targets.findIndex((target) => sameModel(target, model));
      if (index !== -1) {
        targets.splice(index, 1);
      }
    },
    isOwn: (model) => targets.some((target) => sameModel(target, model)),
  };
}
