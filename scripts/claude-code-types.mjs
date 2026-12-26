import ts from "typescript";

import { atLeast, CouldNotRead } from "./claude-code-download.mjs";

/**
 * The names of the capabilities in the types of the Agent SDK, read from the syntax tree of its
 * `sdk.d.ts` (D-CPL3-03). The reader is pure: text goes in, names come out. When it loses its place,
 * or finds fewer names than a floor, it throws `CouldNotRead`, so that no family is judged on half a
 * source (D-CPL3-06). A floor stands a little below the number of today.
 */

// The types and the constants of a file, by name.
const declarationsOf = (tree) =>
  Map.groupBy(
    tree.statements.flatMap((statement) => {
      if (ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement)) {
        return [statement];
      }

      return ts.isVariableStatement(statement) ? [...statement.declarationList.declarations] : [];
    }),
    ({ name }) => name.getText(tree),
  );

const literalOf = (type) =>
  type !== undefined && ts.isLiteralTypeNode(type) ? type.literal.text : undefined;

const isEventName = (name) => typeof name === "string" && /^[A-Za-z]{1,60}$/.test(name);

/**
 * The names of the types of one release of the Agent SDK, by family. Each family is a function that
 * gives its ids, or throws `CouldNotRead`.
 */
export function readTypes({ version, types }) {
  const place = `sdk.d.ts of the Agent SDK ${version}`;
  const lost = (what) => new CouldNotRead(`${place}: ${what}`);

  // The parser runs out of stack on types that are nested too deep. That is a fault of the source.
  function parsed() {
    try {
      return ts.createSourceFile("sdk.d.ts", types, ts.ScriptTarget.ESNext, true);
    } catch (error) {
      throw error instanceof RangeError ? lost("does not parse") : error;
    }
  }

  const tree = parsed();

  if (tree.parseDiagnostics.length > 0) {
    throw lost("does not parse");
  }

  const declarations = declarationsOf(tree);

  function declared(name) {
    const nodes = declarations.get(name) ?? [];

    if (nodes.length !== 1) {
      throw lost(nodes.length === 0 ? `holds no ${name}` : `holds ${name} ${nodes.length} times`);
    }

    return nodes[0];
  }

  function events() {
    const { type } = declared("HOOK_EVENTS");
    const tuple = type !== undefined && ts.isTypeOperatorNode(type) ? type.type : type;
    const names =
      tuple !== undefined && ts.isTupleTypeNode(tuple) ? tuple.elements.map(literalOf) : [];

    if (names.length === 0 || !names.every(isEventName)) {
      throw lost("holds no list of names in HOOK_EVENTS");
    }

    names.forEach((event) => declared(`${event}HookInput`));

    const stray = [...declarations.keys()].find((name) => {
      const event = /^(.+)Hook(?:Input|SpecificOutput)$/.exec(name)?.[1];

      return event !== undefined && event !== "Base" && !names.includes(event);
    });

    if (stray !== undefined) {
      throw lost(`holds the type ${stray}, and HOOK_EVENTS holds no such event`);
    }

    return names;
  }

  return {
    "hook.event": () => {
      const ids = events().map((event) => `hook.event.${event}`);

      return new Set(atLeast(32, ids, `${place}, the names of hook.event`));
    },
  };
}
