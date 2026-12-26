import { readFileSync } from "node:fs";
import path from "node:path";

import ts from "typescript";

/**
 * The readers of what the parity gate compares a ledger row with: the tables of the code (PLDG-02).
 * A reader throws when it finds less than a working reader must find, because an empty result would
 * let the gate judge nothing.
 */

function atLeast(floor, entries, what) {
  if (entries.size < floor) {
    throw new Error(`the reader found ${entries.size} ${what}, fewer than ${floor}`);
  }

  return entries;
}

// What a constant holds under `as const`, `satisfies`, `new Set(...)`, and `Object.freeze(...)`.
function bareValue(node) {
  if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) {
    return bareValue(node.expression);
  }

  const isWrapper =
    (ts.isNewExpression(node) && node.expression.getText() === "Set") ||
    (ts.isCallExpression(node) && node.expression.getText() === "Object.freeze");

  return isWrapper && node.arguments?.length === 1 ? bareValue(node.arguments[0]) : node;
}

/** The texts of the list constant `name` in `file`, read from the syntax tree. */
export function readCodeTable(projectRoot, file, name) {
  const source = readFileSync(path.join(projectRoot, file), "utf8");
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.ESNext, true);
  const constant = tree.statements
    .filter(ts.isVariableStatement)
    .flatMap((statement) => statement.declarationList.declarations)
    .find((declaration) => declaration.name.getText() === name);

  if (constant?.initializer === undefined) {
    throw new Error(`${file} has no constant ${name}, which the gate compares with the ledger`);
  }

  const value = bareValue(constant.initializer);

  if (!ts.isArrayLiteralExpression(value) || !value.elements.every(ts.isStringLiteralLike)) {
    throw new Error(`${file}: ${name} is not a plain list of texts, so the gate cannot read it`);
  }

  return atLeast(1, new Set(value.elements.map((element) => element.text)), `names in ${name}`);
}
