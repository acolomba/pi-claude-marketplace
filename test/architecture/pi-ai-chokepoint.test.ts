import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import ts from "typescript";

import { EXTENSION_ROOT_REL } from "./gate-targets.ts";
import { REPO_ROOT } from "./source-scan.ts";

const FACADE = `${EXTENSION_ROOT_REL}/platform/pi-api.ts`;
const MODEL_PACKAGE = "@earendil-works/pi-ai";

function moduleSpecifier(node: ts.Node): ts.Node | undefined {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
    return node.moduleSpecifier;
  }

  if (ts.isExternalModuleReference(node)) {
    return node.expression;
  }

  if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
    return node.argument.literal;
  }

  if (ts.isCallExpression(node)) {
    const callee = node.expression;
    if (
      callee.kind === ts.SyntaxKind.ImportKeyword ||
      (ts.isIdentifier(callee) && callee.text === "require")
    ) {
      return node.arguments[0];
    }
  }

  return undefined;
}

function directModelImports(file: string, source: string): string[] {
  const imports: string[] = [];
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);

  function visit(node: ts.Node): void {
    let specifier = moduleSpecifier(node);
    while (specifier && (ts.isParenthesizedExpression(specifier) || ts.isAsExpression(specifier))) {
      specifier = specifier.expression;
    }

    if (specifier && ts.isStringLiteralLike(specifier)) {
      const name = specifier.text;
      if (name === MODEL_PACKAGE || name.startsWith(`${MODEL_PACKAGE}/`)) {
        imports.push(`${file} imports ${name}`);
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(tree);
  return imports;
}

test("reports a nested dynamic model import in the Pi facade", () => {
  // arrange
  const source = 'async function load() { return import("@earendil-works/pi-ai/providers/faux"); }';

  // act
  const imports = directModelImports(FACADE, source);

  // assert
  assert.deepStrictEqual(imports, [
    "extensions/pi-claude-marketplace/platform/pi-api.ts imports @earendil-works/pi-ai/providers/faux",
  ]);
});

test("reports each direct model package reference in source order", () => {
  // arrange
  const file = `${EXTENSION_ROOT_REL}/index.ts`;
  const source = [
    'import "@earendil-works/pi-ai";',
    'import type { Model } from "@earendil-works/pi-ai/models";',
    'export * from "@earendil-works/pi-ai/providers/example";',
    'export type { Api } from "@earendil-works/pi-ai/api/example";',
    'import auth = require("@earendil-works/pi-ai/oauth");',
    'type Input = import("@earendil-works/pi-ai/utils/example").Input;',
    'const provider = require("@earendil-works/pi-ai/providers/deep/example");',
    "void import(`@earendil-works/pi-ai/compat`);",
    'void import(("@earendil-works/pi-ai/session-resources" as const));',
  ].join("\n");

  // act
  const imports = directModelImports(file, source);

  // assert
  assert.deepStrictEqual(imports, [
    `${file} imports @earendil-works/pi-ai`,
    `${file} imports @earendil-works/pi-ai/models`,
    `${file} imports @earendil-works/pi-ai/providers/example`,
    `${file} imports @earendil-works/pi-ai/api/example`,
    `${file} imports @earendil-works/pi-ai/oauth`,
    `${file} imports @earendil-works/pi-ai/utils/example`,
    `${file} imports @earendil-works/pi-ai/providers/deep/example`,
    `${file} imports @earendil-works/pi-ai/compat`,
    `${file} imports @earendil-works/pi-ai/session-resources`,
  ]);
});

test("ignores comments, string data and neighboring packages", () => {
  // arrange
  const source = [
    '// import "@earendil-works/pi-ai";',
    '/* require("@earendil-works/pi-ai/oauth") */',
    'const note = `import("@earendil-works/pi-ai")`;',
    'import "@earendil-works/pi-ai-extra";',
    'export * from "@earendil-works/pi-air/models";',
    'log("@earendil-works/pi-ai");',
  ].join("\n");

  // act
  const imports = directModelImports(FACADE, source);

  // assert
  assert.deepStrictEqual(imports, []);
});

test("no extension source imports pi-ai directly", async () => {
  // arrange
  const root = path.join(REPO_ROOT, EXTENSION_ROOT_REL);
  const names = await readdir(root, { recursive: true });
  const files = names
    .filter((name) => name.endsWith(".ts"))
    .map((name) => path.posix.join(EXTENSION_ROOT_REL, name.split(path.sep).join("/")));

  // act
  const imports: string[] = [];
  const visited: string[] = [];
  for (const file of files) {
    const source = await readFile(path.join(REPO_ROOT, file), "utf8");
    imports.push(...directModelImports(file, source));
    visited.push(file);
  }

  // assert
  assert.ok(visited.includes(`${EXTENSION_ROOT_REL}/index.ts`));
  assert.ok(visited.includes(FACADE));
  assert.ok(visited.includes(`${EXTENSION_ROOT_REL}/bridges/hooks/handler-router.ts`));
  assert.deepStrictEqual(visited, files);
  assert.deepStrictEqual(imports, []);
});
