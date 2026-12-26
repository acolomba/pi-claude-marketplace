import ts from "typescript";

import { atLeast, CouldNotRead } from "./claude-code-download.mjs";

/**
 * The names of the capabilities in the types of the Agent SDK, read from the syntax tree of its
 * `sdk.d.ts` (D-CPL3-03). The reader is pure: text goes in, names come out. When it loses its place,
 * or finds fewer names than a floor, it throws `CouldNotRead`, so that no family is judged on half a
 * source (D-CPL3-06). A floor stands a little below the number of today.
 *
 * `AgentDefinition` is left out on purpose. It is the API of the SDK, and the frontmatter of an agent
 * has its own table in the documentation (D-CPL3-04).
 */

const { SyntaxKind: Kind } = ts;

/** `read`, which runs once. A later call gives the same value or throws the same error. */
function lazy(read) {
  let result;

  return () => {
    if (result === undefined) {
      try {
        result = { value: read() };
      } catch (error) {
        result = { error };
      }
    }

    if (result.error !== undefined) {
      throw result.error;
    }

    return result.value;
  };
}

const commentText = (comment) =>
  comment
    .replaceAll(/^\/\*\*?|\*\/$|^\/\//g, "")
    .replaceAll(/^[ \t]*\* ?/gm, "")
    .replaceAll(/\s+/g, " ")
    .trim();

function wordOf(kind, scanner) {
  switch (kind) {
    case Kind.WhitespaceTrivia:
    case Kind.NewLineTrivia:
    case Kind.SemicolonToken:
      return [];
    case Kind.SingleLineCommentTrivia:
    case Kind.MultiLineCommentTrivia:
      return [`/* ${commentText(scanner.getTokenText())} */`];
    case Kind.StringLiteral:
      return [JSON.stringify(scanner.getTokenValue())];
    default:
      return [scanner.getTokenText()];
  }
}

// The words of a type, so that another layout of the file is no change. Each node in `own` gives the
// one word `{}`.
function wordsOf(node, tree, own = []) {
  const start = node.getStart(tree);
  const scanner = ts.createScanner(
    ts.ScriptTarget.ESNext,
    false,
    ts.LanguageVariant.Standard,
    node.getText(tree),
  );
  const words = [];
  let end = start;

  for (let kind = scanner.scan(); kind !== Kind.EndOfFileToken; kind = scanner.scan()) {
    const at = start + scanner.getTokenStart();
    const hidden = own.find((part) => part.getStart(tree) === at);

    if (at >= end && hidden !== undefined) {
      words.push("{}");
      end = hidden.end;
    } else if (at >= end) {
      words.push(...wordOf(kind, scanner));
    }
  }

  return words
    .join(" ")
    .replaceAll(/\{\}(?: \| \{\})+/g, "{}")
    .replaceAll(/([(<:=]|=>) \| /g, "$1 ")
    .replace(/^\| /, "")
    .replaceAll(/, ([}\]>)])/g, "$1");
}

const commentOf = (node) =>
  ts
    .getJSDocCommentsAndTags(node)
    .filter(ts.isJSDoc)
    .map((comment) => commentText(comment.getText()))
    .join(" ");

const nameOf = ({ name }) => name?.getText() ?? "";
const byName = (left, right) =>
  Number(nameOf(left) > nameOf(right)) - Number(nameOf(left) < nameOf(right));

/**
 * The text of a node with the fields of each object in the order of their names, so that another order
 * of them is no change of a type.
 */
function inOrder(node, text) {
  const isObject = ts.isTypeLiteralNode(node) || ts.isInterfaceDeclaration(node);
  const fields = isObject ? [...node.members] : [];
  const sorted = fields.toSorted(byName);
  const parts = [];
  let at = node.getFullStart();

  ts.forEachChild(node, (child) => {
    const field = sorted[fields.indexOf(child)];

    parts.push(
      text.slice(at, child.getFullStart()),
      field === undefined ? inOrder(child, text) : `${inOrder(field, text).replace(/[;,]$/, "")};`,
    );
    at = child.end;
  });

  return [...parts, text.slice(at, node.end)].join("");
}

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

// Each node in `node`, or itself, that `test` takes. An outer one stands before those inside it.
function everyNode(node, test) {
  const found = test(node) ? [node] : [];

  ts.forEachChild(node, (child) => {
    found.push(...everyNode(child, test));
  });

  return found;
}

const isField = (member) =>
  ts.isPropertySignature(member) &&
  (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name));

const fieldOf = (members, name) =>
  members.find((member) => isField(member) && member.name.text === name);

const isObjectWith = (name) => (node) =>
  ts.isTypeLiteralNode(node) && fieldOf(node.members, name) !== undefined;

// The type inside an array, a pair of brackets, or an alias.
function innerOf(node) {
  if (ts.isArrayTypeNode(node)) {
    return node.elementType;
  }

  return ts.isParenthesizedTypeNode(node) || ts.isTypeAliasDeclaration(node)
    ? node.type
    : undefined;
}

const literalOf = (type) =>
  type !== undefined && ts.isLiteralTypeNode(type) ? type.literal.text : undefined;

const typeNameOf = ({ members }, field) => literalOf(fieldOf(members, field)?.type);

// The parts of these types whose fields have names of their own. A change in one is reported there, so
// the text of the type leaves it out. A part of another form stays in the text, so that a new one shows.
const OWN_PARTS = {
  "hook.group.hooks": isObjectWith("type"),
  "hook.output.*.hookSpecificOutput": (node) =>
    ts.isTypeReferenceNode(node) && /HookSpecificOutput$/.test(node.typeName.getText()),
  "setting.key.extraKnownMarketplaces": (node) =>
    isObjectWith("source")(node) && typeNameOf(node, "source") !== undefined,
  "setting.key.hooks": isObjectWith("hooks"),
};

const isEventName = (name) => typeof name === "string" && /^[A-Za-z]{1,60}$/.test(name);

/**
 * The names of the types of one release of the Agent SDK, by family. Each family is a function that
 * gives a map from an id to the texts of its type, or throws `CouldNotRead`.
 */
export function readTypes({ version, types }) {
  const place = `sdk.d.ts of the Agent SDK ${version}`;
  const lost = (what) => new CouldNotRead(`${place}: ${what}`);

  // The parser runs out of stack on types that are nested too deep. That is a fault of the source.
  function parsed(read) {
    try {
      const file = ts.createSourceFile("sdk.d.ts", read(), ts.ScriptTarget.ESNext, true);

      if (file.parseDiagnostics.length === 0) {
        return file;
      }
    } catch (error) {
      if (!(error instanceof RangeError)) {
        throw error;
      }
    }

    throw lost("does not parse");
  }

  const asPublished = parsed(() => types);
  const tree = parsed(() => inOrder(asPublished, types));

  const declarations = declarationsOf(tree);

  function declared(name) {
    const nodes = declarations.get(name) ?? [];

    if (nodes.length !== 1) {
      throw lost(nodes.length === 0 ? `holds no ${name}` : `holds ${name} ${nodes.length} times`);
    }

    return nodes[0];
  }

  // The member lists of each object in a type. A form that is not known is an error, because a
  // field in it would be lost unseen.
  function objectsOf(node, skipped = []) {
    if (node === undefined) {
      throw lost("holds a field with no type");
    }

    if (ts.isTypeLiteralNode(node) || (ts.isInterfaceDeclaration(node) && !node.heritageClauses)) {
      return [node.members];
    }

    if (ts.isUnionTypeNode(node) || ts.isIntersectionTypeNode(node)) {
      return node.types.flatMap((part) => objectsOf(part, skipped));
    }

    if (ts.isTypeReferenceNode(node)) {
      const name = node.typeName.getText(tree);

      return skipped.includes(name) ? [] : objectsOf(declared(name), [...skipped, name]);
    }

    const inner = innerOf(node);

    if (inner === undefined) {
      throw lost(`holds a type of the form ${Kind[node.kind]}, which the check does not know`);
    }

    return objectsOf(inner, skipped);
  }

  // Each type of the file that `node` names, and each that those name, once.
  function namedTypes(node, seen = new Set()) {
    for (const reference of everyNode(node, ts.isTypeReferenceNode)) {
      const name = reference.typeName.getText(tree);

      if (declarations.has(name) && !seen.has(name)) {
        seen.add(name);
        declarations.get(name).forEach((declaration) => namedTypes(declaration, seen));
      }
    }

    return seen;
  }

  function textOf(id, { type, questionToken }, comment) {
    if (type === undefined) {
      return comment;
    }

    const isOwn = OWN_PARTS[id];
    const own = isOwn === undefined ? [] : everyNode(type, isOwn);
    const named = isOwn === undefined ? [...namedTypes(type)] : [];

    return [
      `${comment} :: ${questionToken === undefined ? "" : "? "}${wordsOf(type, tree, own)}`,
      ...named.flatMap((name) =>
        declarations.get(name).map((node) => `${name} = ${commentOf(node)} ${wordsOf(node, tree)}`),
      ),
    ].join(" ; ");
  }

  // The fields of `objects` as `<prefix>.<field>`. A field of several objects has several texts.
  function fieldsOf(prefix, objects) {
    const names = new Map();

    for (const member of objects.flatMap((members) => [...members])) {
      if (!isField(member)) {
        throw lost(`holds a member of ${prefix} that is no field`);
      }

      const id = `${prefix}.${member.name.text}`;

      names.set(id, [...(names.get(id) ?? []), textOf(id, member, commentOf(member))]);
    }

    return names;
  }

  // The fields of a declared type, without those of the types in `skipped`.
  function fieldsOfType(prefix, name, { floor = 1, skipped = [] } = {}) {
    const names = fieldsOf(prefix, objectsOf(declared(name), skipped));

    atLeast(floor, [...names.keys()], `${place}, the type ${name}`);

    return names;
  }

  const join = (maps) => new Map(maps.flatMap((names) => [...names]));

  // The fields of each object below its type name. Several objects can have one type name.
  const fieldsByType = (prefix, objects) =>
    join(
      [...Map.groupBy(objects, ({ type }) => type)].map(([type, same]) =>
        fieldsOf(
          `${prefix}.${type}`,
          same.map(({ members }) => members),
        ),
      ),
    );

  const events = lazy(() => {
    const { type } = declared("HOOK_EVENTS");
    const tuple = type !== undefined && ts.isTypeOperatorNode(type) ? type.type : type;
    const names =
      tuple !== undefined && ts.isTupleTypeNode(tuple) ? tuple.elements.map(literalOf) : [];

    if (names.length === 0 || !names.every(isEventName)) {
      throw lost("holds no list of names in HOOK_EVENTS");
    }

    const stray = [...declarations.keys()].find((name) => {
      const event = /^(.+)Hook(?:Input|SpecificOutput)$/.exec(name)?.[1];

      return event !== undefined && event !== "Base" && !names.includes(event);
    });

    if (stray !== undefined) {
      throw lost(`holds the type ${stray}, and HOOK_EVENTS holds no such event`);
    }

    return names;
  });

  const settings = lazy(() =>
    objectsOf(declared("Settings"))
      .flatMap((members) => [...members])
      .filter((member) => !ts.isIndexSignatureDeclaration(member)),
  );

  function setting(name) {
    const field = fieldOf(settings(), name);

    if (field?.type === undefined) {
      throw lost(`holds no ${name} in Settings`);
    }

    return field.type;
  }

  const group = lazy(() => {
    const groups = everyNode(setting("hooks"), isObjectWith("hooks"));

    if (groups.length !== 1) {
      throw lost(`holds ${groups.length} hook groups in Settings.hooks, and the check knows one`);
    }

    return groups[0];
  });

  const handlers = lazy(() =>
    objectsOf(fieldOf(group().members, "hooks").type).map((members) => {
      const type = typeNameOf({ members }, "type");

      if (type === undefined) {
        throw lost("holds a hook handler with no type");
      }

      return { type, members };
    }),
  );

  // An object whose `source` is no word holds the sources there.
  const sources = lazy(() =>
    everyNode(setting("extraKnownMarketplaces"), isObjectWith("source")).flatMap((node) => {
      const type = typeNameOf(node, "source");

      if (type !== undefined) {
        return [{ type, members: node.members }];
      }

      if (everyNode(fieldOf(node.members, "source"), isObjectWith("source")).length === 0) {
        throw lost("holds a marketplace source with no type");
      }

      return [];
    }),
  );

  const families = {
    "hook.event": {
      floor: 32,
      read: () =>
        new Map(
          events().map((event) => [
            `hook.event.${event}`,
            [commentOf(declared(`${event}HookInput`))],
          ]),
        ),
    },
    "hook.input": {
      floor: 165,
      read: () =>
        join([
          fieldsOfType("hook.input.*", "BaseHookInput", { floor: 9 }),
          ...events().map((event) =>
            fieldsOfType(`hook.input.${event}`, `${event}HookInput`, {
              skipped: ["BaseHookInput"],
            }),
          ),
        ]),
    },
    "hook.output": {
      floor: 66,
      read: () =>
        join([
          fieldsOfType("hook.output.*", "HookJSONOutput", {
            floor: 7,
            skipped: ["AsyncHookJSONOutput"],
          }),
          fieldsOfType("hook.output.async", "AsyncHookJSONOutput"),
          ...events()
            .map((event) => [`hook.output.${event}`, `${event}HookSpecificOutput`])
            .filter(([, name]) => declarations.has(name))
            .map(([prefix, name]) => fieldsOfType(prefix, name)),
        ]),
    },
    "hook.type": {
      floor: 4,
      read: () => new Map(handlers().map(({ type }) => [`hook.type.${type}`, [""]])),
    },
    "hook.handler": { floor: 39, read: () => fieldsByType("hook.handler", handlers()) },
    "hook.group": { floor: 1, read: () => fieldsOf("hook.group", [group().members]) },
    "marketplace.source": { floor: 44, read: () => fieldsByType("marketplace.source", sources()) },
    "setting.key": { floor: 170, read: () => fieldsOf("setting.key", [settings()]) },
  };

  return Object.fromEntries(
    Object.entries(families).map(([family, { floor, read }]) => [
      family,
      lazy(() => {
        const names = read();

        atLeast(floor, [...names.keys()], `${place}, the names of ${family}`);

        return names;
      }),
    ]),
  );
}
