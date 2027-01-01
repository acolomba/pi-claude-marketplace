import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  canonicalBindingsBytes,
  claimForkChild,
  deleteForkLaunch,
  forkBindingJudged,
  forkBindings,
  forkLaunchLoaded,
  isForkChild,
  markForkBindingJudged,
  markForkLaunchLoaded,
  recordForkLimit,
  forkLimit,
  readForkBinding,
  readForkLaunch,
  setForkLaunch,
  withForkRules,
} from "../../../extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts";

import type { ForkBinding } from "../../../extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts";
import type { ChildLimits } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/child-limits.ts";

const LAUNCHES = Symbol.for("pi-claude-marketplace.fork-launch.v1");

const MARKS = Symbol.for("pi-claude-marketplace.fork-launch-loaded.v1");

const AGENT = "general-purpose-fork-1a2b3c4d";

describe("setForkLaunch", () => {
  test("stores a frozen copy of the launch under its name", () => {
    // arrange
    const slot = {};
    const rules = ["Write"];

    // act
    const stored = setForkLaunch(AGENT, { rules }, slot);
    rules.push("Bash");

    // assert
    assert.strictEqual(stored, "set");
    const read = readForkLaunch(AGENT, slot);
    assert.deepStrictEqual(read, { kind: "launch", launch: { rules: ["Write"] } });
    const launch = read.kind === "launch" ? read.launch : undefined;
    assert.deepStrictEqual([Object.isFrozen(launch), Object.isFrozen(launch?.rules)], [true, true]);
  });

  test("D-FCH-03: keeps a frozen copy of the permission for hooks", () => {
    // arrange
    const slot = {};
    const hooks = { claudeAgent: "Explore" };

    // act
    setForkLaunch(AGENT, { rules: [], hooks }, slot);
    hooks.claudeAgent = "Plan";

    // assert
    const read = readForkLaunch(AGENT, slot);
    assert.deepStrictEqual(read, {
      kind: "launch",
      launch: { rules: [], hooks: { claudeAgent: "Explore" } },
    });
    const launch = read.kind === "launch" ? read.launch : undefined;
    assert.deepStrictEqual([Object.isFrozen(launch), Object.isFrozen(launch?.hooks)], [true, true]);
  });

  test("T-06-16: a name that has a launch is taken and keeps its launch", () => {
    // arrange
    const slot = {};
    setForkLaunch(AGENT, { rules: ["Write"] }, slot);

    // act
    const stored = setForkLaunch(AGENT, { rules: [] }, slot);

    // assert
    assert.strictEqual(stored, "taken");
    assert.deepStrictEqual(readForkLaunch(AGENT, slot), {
      kind: "launch",
      launch: { rules: ["Write"] },
    });
  });

  test("T-06-13: a slot that holds something other than the launches is taken and kept", () => {
    // arrange
    const held = { other: true };
    const slot = { [LAUNCHES]: held };

    // act
    const stored = setForkLaunch(AGENT, { rules: [] }, slot);

    // assert
    assert.strictEqual(stored, "taken");
    assert.strictEqual(slot[LAUNCHES], held);
  });
});

describe("deleteForkLaunch", () => {
  test("removes only the launch of its name", () => {
    // arrange
    const slot = {};
    setForkLaunch(AGENT, { rules: ["Write"] }, slot);
    setForkLaunch("Explore-fork-5e6f7081", { rules: ["Bash"] }, slot);

    // act
    deleteForkLaunch(AGENT, slot);

    // assert
    assert.deepStrictEqual(
      [readForkLaunch(AGENT, slot), readForkLaunch("Explore-fork-5e6f7081", slot)],
      [{ kind: "missing" }, { kind: "launch", launch: { rules: ["Bash"] } }],
    );
  });

  test("leaves a slot with no launches as it is", () => {
    // arrange
    const slot = {};

    // act
    deleteForkLaunch(AGENT, slot);

    // assert
    assert.deepStrictEqual(Reflect.ownKeys(slot), []);
  });
});

describe("readForkLaunch", () => {
  test("reads no launch for a name the launches do not hold", () => {
    // arrange
    const slot = {};
    setForkLaunch("Explore-fork-5e6f7081", { rules: [] }, slot);

    // act
    const launch = readForkLaunch(AGENT, slot);

    // assert
    assert.deepStrictEqual(launch, { kind: "missing" });
  });

  test("D-FCH-03: reads a slot that was never written as missing", () => {
    // arrange
    const slot = {};

    // act
    const launch = readForkLaunch(AGENT, slot);

    // assert
    assert.deepStrictEqual(launch, { kind: "missing" });
  });

  for (const { label, slot } of [
    { label: "a slot whose value is null", slot: { [LAUNCHES]: null } },
    {
      label: "an entry whose hooks are no object",
      slot: { [LAUNCHES]: new Map([[AGENT, { rules: [], hooks: true }]]) },
    },
    {
      label: "an entry whose hooks name no agent",
      slot: { [LAUNCHES]: new Map([[AGENT, { rules: [], hooks: {} }]]) },
    },
    {
      label: "an entry whose hooks have an empty agent name",
      slot: { [LAUNCHES]: new Map([[AGENT, { rules: [], hooks: { claudeAgent: "" } }]]) },
    },
    { label: "a slot that holds a plain object", slot: { [LAUNCHES]: { [AGENT]: { rules: [] } } } },
    {
      label: "an entry whose rules are no list of strings",
      slot: { [LAUNCHES]: new Map([[AGENT, { rules: "Write" }]]) },
    },
    {
      label: "an entry whose rules cannot be read",
      slot: {
        [LAUNCHES]: new Map([
          [
            AGENT,
            {
              get rules(): never {
                throw new Error("unreadable rules");
              },
            },
          ],
        ]),
      },
    },
  ]) {
    test(`D-RG6-04: reads ${label} as unreadable`, () => {
      // arrange
      const holder: object = slot;

      // act
      const launch = readForkLaunch(AGENT, holder);

      // assert
      assert.deepStrictEqual(launch, { kind: "unreadable" });
    });
  }
});

describe("markForkLaunchLoaded", () => {
  test("D-RG6-04: marks the name in a slot of its own", () => {
    // arrange
    const slot = {};

    // act
    markForkLaunchLoaded(AGENT, slot);

    // assert
    assert.deepStrictEqual(
      [forkLaunchLoaded(AGENT, slot), forkLaunchLoaded("Explore-fork-5e6f7081", slot)],
      [true, false],
    );
    assert.ok(Reflect.get(slot, MARKS) instanceof Set);
  });

  test("D-RG6-04: a slot of another shape keeps what it holds and holds no mark", () => {
    // arrange
    const held = [AGENT];
    const slot = { [MARKS]: held };

    // act
    markForkLaunchLoaded(AGENT, slot);

    // assert
    assert.deepStrictEqual([slot[MARKS], forkLaunchLoaded(AGENT, slot)], [held, false]);
  });
});

describe("forkLaunchLoaded", () => {
  for (const { label, slot } of [
    { label: "a slot with no marks", slot: {} },
    { label: "a slot that holds a plain object", slot: { [MARKS]: { [AGENT]: true } } },
    {
      label: "a slot whose marks cannot be read",
      slot: Object.defineProperty({}, MARKS, {
        get: () => {
          throw new Error("unreadable marks");
        },
      }),
    },
  ]) {
    test(`D-RG6-04: reads ${label} as no mark`, () => {
      // arrange
      const holder: object = slot;

      // act
      const loaded = forkLaunchLoaded(AGENT, holder);

      // assert
      assert.strictEqual(loaded, false);
    });
  }

  test("D-RG6-04: deleteForkLaunch removes the mark with the launch", () => {
    // arrange
    const slot = {};
    setForkLaunch(AGENT, { rules: ["Write"] }, slot);
    markForkLaunchLoaded(AGENT, slot);
    markForkLaunchLoaded("Explore-fork-5e6f7081", slot);

    // act
    deleteForkLaunch(AGENT, slot);

    // assert
    assert.deepStrictEqual(
      [forkLaunchLoaded(AGENT, slot), forkLaunchLoaded("Explore-fork-5e6f7081", slot)],
      [false, true],
    );
  });
});

const JUDGED = Symbol.for("pi-claude-marketplace.fork-binding-judged.v1");

const FORK_CHILD_KEY = Symbol.for("pi-claude-marketplace.fork-child.v1");

describe("claimForkChild", () => {
  test("D-FCH-03: claims one session beside the sessions that are claimed already", () => {
    // arrange
    const slot = {};
    const [first, second, other] = [{}, {}, {}];

    // act
    claimForkChild(first, slot);
    claimForkChild(second, slot);

    // assert
    assert.deepStrictEqual(
      [first, second, other].map((session) => isForkChild(session, slot)),
      [true, true, false],
    );
  });

  test("D-FCH-03: rejects a slot that holds something else and leaves it", () => {
    // arrange
    const slot = { [FORK_CHILD_KEY]: "taken" };

    // act & assert
    assert.throws(() => {
      claimForkChild({}, slot);
    }, TypeError);
    assert.deepStrictEqual(slot, { [FORK_CHILD_KEY]: "taken" });
  });
});

describe("isForkChild", () => {
  test("D-FCH-03: knows no fork in a slot that was never written", () => {
    // arrange
    const slot = {};

    // act
    const claimed = isForkChild({}, slot);

    // assert
    assert.strictEqual(claimed, false);
  });

  test("D-FCH-03: takes every child for a fork's when the slot holds something else", () => {
    // arrange
    const slot = { [FORK_CHILD_KEY]: new Set() };

    // act
    const claimed = isForkChild({}, slot);

    // assert
    assert.strictEqual(claimed, true);
  });

  test("D-FCH-03: keeps the claim when the launch of the child is deleted", () => {
    // arrange
    const slot = {};
    const session = {};
    setForkLaunch("demo-fork-1", { rules: [] }, slot);
    claimForkChild(session, slot);

    // act
    deleteForkLaunch("demo-fork-1", slot);

    // assert
    assert.strictEqual(isForkChild(session, slot), true);
  });
});

describe("forkBindingJudged", () => {
  test("D-RG6-04: a fresh slot holds no mark", () => {
    // arrange
    const slot = {};

    // act
    const judged = forkBindingJudged(slot);

    // assert
    assert.strictEqual(judged, false);
  });

  test("D-RG6-04: markForkBindingJudged sets the mark", () => {
    // arrange
    const slot = {};

    // act
    markForkBindingJudged(slot);

    // assert
    assert.strictEqual(forkBindingJudged(slot), true);
  });

  for (const { label, slot } of [
    { label: "a slot whose key holds another value", slot: { [JUDGED]: "yes" } },
    {
      label: "a slot whose read throws",
      slot: Object.defineProperty({}, JUDGED, {
        get: () => {
          throw new Error("unreadable mark");
        },
      }),
    },
  ]) {
    test(`D-RG6-04: reads ${label} as no mark`, () => {
      // arrange
      const holder: object = slot;

      // act
      const judged = forkBindingJudged(holder);

      // assert
      assert.strictEqual(judged, false);
    });
  }
});

/** The bindings variable of a child whose launch carried `text`. */
function bindingsEnv(text: string): NodeJS.ProcessEnv {
  return { PI_SUBAGENT_EXTENSION_BINDINGS: text };
}

/** Bindings of exactly `bytes` UTF-8 bytes, and their one rule, made of two-byte characters. */
function bindingsOfBytes(bytes: number): { readonly text: string; readonly rule: string } {
  const frame = (rule: string): string =>
    `{"pi-claude-marketplace/1":{"claudeAgent":"Explore","skill":"demo-scan","rules":["${rule}"]}}`;
  const room = bytes - Buffer.byteLength(frame(""), "utf8");
  const rule = `${"\u00e9".repeat(Math.floor(room / 2))}${"a".repeat(room % 2)}`;
  return { text: frame(rule), rule };
}

describe("readForkBinding", () => {
  test("D-RG6-04: a child with no bindings variable reads no binding", () => {
    // arrange
    const env: NodeJS.ProcessEnv = {};

    // act
    const binding = readForkBinding(env);

    // assert
    assert.strictEqual(binding, undefined);
  });

  test("D-RG6-04: bindings without this extension's namespace give no binding", () => {
    // arrange
    const env = bindingsEnv('{"other/1":{"x":1}}');

    // act
    const binding = readForkBinding(env);

    // assert
    assert.strictEqual(binding, undefined);
  });

  test("D-RG6-04: reads the entry of this extension's namespace", () => {
    // arrange
    const env = bindingsEnv(
      '{"other/1":{"x":1},"pi-claude-marketplace/1":{"claudeAgent":"Explore","skill":"demo-scan","rules":["Write","Agent"]}}',
    );

    // act
    const binding = readForkBinding(env);

    // assert
    assert.deepStrictEqual(binding, {
      claudeAgent: "Explore",
      skill: "demo-scan",
      rules: ["Write", "Agent"],
    } satisfies ForkBinding);
  });

  for (const { label, text } of [
    { label: "text that is not JSON", text: "not json" },
    { label: "a list", text: "[]" },
    { label: "null", text: "null" },
    { label: "a string", text: '"text"' },
    {
      label: "an entry without rules",
      text: '{"pi-claude-marketplace/1":{"claudeAgent":"Explore","skill":"demo-scan"}}',
    },
    {
      label: "an entry with another key",
      text: '{"pi-claude-marketplace/1":{"claudeAgent":"Explore","skill":"demo-scan","rules":[],"effort":"high"}}',
    },
    {
      label: "an entry with a rule that is not a string",
      text: '{"pi-claude-marketplace/1":{"claudeAgent":"Explore","skill":"demo-scan","rules":[1]}}',
    },
    {
      label: "an entry with an empty agent",
      text: '{"pi-claude-marketplace/1":{"claudeAgent":"","skill":"demo-scan","rules":[]}}',
    },
    {
      label: "an entry with an empty skill",
      text: '{"pi-claude-marketplace/1":{"claudeAgent":"Explore","skill":"","rules":[]}}',
    },
  ]) {
    test(`D-RG5-07 / D-RG6-04: reads ${label} as unreadable`, () => {
      // arrange
      const env = bindingsEnv(text);

      // act
      const binding = readForkBinding(env);

      // assert
      assert.strictEqual(binding, "unreadable");
    });
  }

  test("D-RG5-07: reads bindings of exactly 65,536 bytes", () => {
    // arrange
    const { text, rule } = bindingsOfBytes(65_536);

    // act
    const binding = readForkBinding(bindingsEnv(text));

    // assert
    assert.deepStrictEqual(binding, { claudeAgent: "Explore", skill: "demo-scan", rules: [rule] });
  });

  test("D-RG5-07: reads bindings of 65,537 bytes as unreadable", () => {
    // arrange
    const { text } = bindingsOfBytes(65_537);

    // act
    const binding = readForkBinding(bindingsEnv(text));

    // assert
    assert.strictEqual(binding, "unreadable");
  });
});

function exploreBinding(rules: readonly string[]): ForkBinding {
  return { claudeAgent: "Explore", skill: "demo-scan", rules };
}

describe("withForkRules", () => {
  for (const { label, inherited, rules, expectedLimits } of [
    {
      label: "puts the inherited rules first and keeps each rule once",
      inherited: { kind: "rules", rules: ["Bash(rm *)"] },
      rules: ["Write", "Bash(rm *)"],
      expectedLimits: { kind: "rules", rules: ["Bash(rm *)", "Write"] },
    },
    {
      label: "gives the binding's rules to a child that inherits none",
      inherited: { kind: "none" },
      rules: ["Write"],
      expectedLimits: { kind: "rules", rules: ["Write"] },
    },
    {
      label: "gives no limit when neither side has a rule",
      inherited: { kind: "none" },
      rules: [],
      expectedLimits: { kind: "none" },
    },
    {
      label: "keeps an unreadable inherited value unreadable",
      inherited: { kind: "unreadable" },
      rules: ["Write"],
      expectedLimits: { kind: "unreadable" },
    },
  ] satisfies {
    label: string;
    inherited: ChildLimits;
    rules: string[];
    expectedLimits: ChildLimits;
  }[]) {
    test(`D-RG5-07 / D-RG6-04: ${label}`, () => {
      // arrange
      const binding = exploreBinding(rules);

      // act
      const limits = withForkRules(inherited, binding);

      // assert
      assert.deepStrictEqual(limits, expectedLimits);
    });
  }

  test("D-RG5-07 / D-RG6-04: an unreadable binding makes the limits unreadable", () => {
    // arrange
    const inherited: ChildLimits = { kind: "rules", rules: ["Write"] };

    // act
    const limits = withForkRules(inherited, "unreadable");

    // assert
    assert.deepStrictEqual(limits, { kind: "unreadable" });
  });

  test("D-RG5-07: a child with no binding keeps the inherited value itself", () => {
    // arrange
    const inherited: ChildLimits = { kind: "rules", rules: ["Write"] };

    // act
    const limits = withForkRules(inherited, undefined);

    // assert
    assert.strictEqual(limits, inherited);
  });
});

describe("forkBindings", () => {
  test("D-RG6-02: holds the binding under this extension's one namespace", () => {
    // arrange
    const binding = exploreBinding(["Write"]);

    // act
    const bindings = forkBindings(binding);

    // assert
    assert.deepStrictEqual(bindings, { "pi-claude-marketplace/1": binding });
  });
});

// The bindings of `exploreBinding(["Bash(é)", ""])` are the 96 characters
// {"pi-claude-marketplace/1":{"claudeAgent":"Explore","skill":"demo-scan","rules":["Bash(é)",""]}}
// and `é` takes two bytes in UTF-8, so they take 97 bytes, and each character
// of the second rule adds one.
const EMPTY_FILLER_BYTES = 97;

describe("canonicalBindingsBytes", () => {
  for (const bytes of [16_384, 16_385]) {
    test(`D-RG6-02: counts the UTF-8 bytes of bindings of ${bytes} bytes with a multi-byte rule`, () => {
      // arrange
      const rules = ["Bash(é)", "x".repeat(bytes - EMPTY_FILLER_BYTES)];

      // act
      const counted = canonicalBindingsBytes(forkBindings(exploreBinding(rules)));

      // assert
      assert.strictEqual(counted, bytes);
    });
  }
});

test("a partial result belongs to one launch even if a later fork reuses its name", () => {
  // arrange
  const slot = {};
  setForkLaunch("fork", { rules: [] }, slot);
  const read = readForkLaunch("fork", slot);
  assert.strictEqual(read.kind, "launch");

  // act
  recordForkLimit(read.launch, 2);
  const reached = forkLimit("fork", slot);
  deleteForkLaunch("fork", slot);
  const missing = forkLimit("fork", slot);
  setForkLaunch("fork", { rules: [] }, slot);

  // assert
  assert.deepStrictEqual([reached, missing, forkLimit("fork", slot)], [2, undefined, undefined]);
});
