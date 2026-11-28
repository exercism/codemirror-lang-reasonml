// These tests put the cursor at the `‸` in each snippet of code and ask every
// completion source the language provides what it would offer there.

import { expect, test } from "bun:test";
import { EditorState } from "@codemirror/state";
import { ensureSyntaxTree } from "@codemirror/language";
import { CompletionContext } from "@codemirror/autocomplete";
import type { CompletionResult, CompletionSource } from "@codemirror/autocomplete";
import { reasonml } from "../dist/index.js";

async function labelsAt(code: string, explicit = false) {
  const pos = code.indexOf("‸");
  const doc = code.slice(0, pos) + code.slice(pos + 1);
  // A new state parses for a short time and then stops, which on a busy machine
  // leaves the tree unfinished. This finishes the parse, and the empty
  // transaction hands the finished tree to the state.
  const created = EditorState.create({ doc, extensions: [reasonml()] });
  ensureSyntaxTree(created, doc.length, 5000);
  const state = created.update({}).state;
  const context = new CompletionContext(state, pos, explicit);
  const sources = state.languageDataAt<CompletionSource>("autocomplete", pos);
  const labels: string[] = [];
  for (const source of sources) {
    const result = (await source(context)) as CompletionResult | null;
    if (result) for (const option of result.options) labels.push(option.label);
  }
  return labels;
}

async function offers(code: string, ...names: string[]) {
  const labels = await labelsAt(code);
  for (const name of names) expect(labels).toContain(name);
}

async function withholds(code: string, ...names: string[]) {
  const labels = await labelsAt(code);
  for (const name of names) expect(labels).not.toContain(name);
}

test("keywords, snippets and built-ins are offered", async () => {
  await offers("let x = sw‸", "switch");
  await offers("le‸", "let", "let rec");
  await offers("let f = x => i‸", "if", "int_of_string");
  await offers("ty‸", "type");
  await offers("mo‸", "module", "module type");
  await offers("let f = fu‸", "fun");
  await offers("let x = So‸", "Some", "None");
  await offers("let x: opt‸", "option");
  await offers("let x = Li‸", "List", "Js", "Belt");
});

test("the members of standard modules are offered after the module name", async () => {
  await offers("let x = List.‸", "map", "fold_left", "filter");
  await offers("let x = Array.‸", "map", "make", "to_list");
  await offers("let x = String.le‸", "length");
  await offers("let x = Option.‸", "getWithDefault", "map");
  await offers("let x = Js.String.‸", "split", "replaceByRe");
  await offers("let x = Belt.‸", "List", "Option");
  await offers("let x = Belt.List.‸", "reduce", "keep");
  await withholds("let x = List.‸", "switch", "let", "String");
});

test("the members of a module declared in the file are offered", async () => {
  await offers("module Util = {\n  let double = x => x * 2;\n};\nlet y = Util.‸", "double");
});

test("top-level declarations are offered after they are declared", async () => {
  await offers("let double = x => x * 2;\nlet y = dou‸", "double");
  await withholds("let y = dou‸;\nlet double = x => x * 2;", "double");
  await offers("type shape = | Circle(float) | Square(float);\nlet s = Ci‸", "Circle", "Square", "shape");
  await offers("type point = {xpos: int, ypos: int};\nlet f = (p: po‸", "point");
  await offers("type point = {xpos: int, ypos: int};\nlet f = p => xp‸", "xpos");
  await offers("exception Invalid(string);\nlet e = Inv‸", "Invalid");
});

test("parameters are offered in their own function only", async () => {
  await offers("let area = (width, height) => wid‸", "width", "height");
  await withholds("let area = (width, height) => width * height;\nlet other = wid‸", "width", "height");
  await offers("let f = (~start, ~stop as s, (a, b)) => st‸", "start", "s", "a", "b");
  await offers("let add = value => val‸", "value");
  await offers("let hasMine(board, x) = boa‸", "board", "x");
});

test("names bound in a block are offered inside it", async () => {
  await offers("let f = n => {\n  let doubled = n * 2;\n  dou‸\n}", "doubled", "n");
  await withholds("let f = n => {\n  let doubled = n * 2;\n  doubled\n};\nlet g = dou‸", "doubled");
});

test("switch, fun and for bindings are offered in their bodies", async () => {
  await offers("let f = m => switch (m) {\n| Some(inner) => inn‸\n| None => 0\n}", "inner");
  await withholds("let f = m => switch (m) {\n| Some(inner) => 0\n| None => inn‸\n}", "inner");
  await offers("let f = fun | [head, ...tail] => hea‸ | [] => 0", "head", "tail");
  await offers("for (index in 0 to 10) {\n  Js.log(ind‸)\n}", "index");
  await offers("let f = ({name, age: years}) => na‸", "name", "years");
});

test("nothing is offered inside strings and comments", async () => {
  await withholds('let limit = 1;\nlet f = "li‸"', "limit", "List");
  await withholds("let limit = 1;\n// li‸", "limit", "let");
  await withholds("let limit = 1;\n/* li‸ */", "limit", "let");
  await withholds('let f = "List.‸"', "map");
});

test("module members and built-ins carry their types", async () => {
  const state = EditorState.create({ doc: "let x = List.", extensions: [reasonml()] });
  const context = new CompletionContext(state, state.doc.length, false);
  const sources = state.languageDataAt<CompletionSource>("autocomplete", state.doc.length);
  const details: { [label: string]: string | undefined } = {};
  for (const source of sources) {
    const result = (await source(context)) as CompletionResult | null;
    if (result) for (const option of result.options) details[option.label] = option.detail;
  }
  expect(details["map"]).toBe("('a => 'b, list('a)) => list('b)");
  await offers("let x = Js.Json.‸", "parseExn", "stringify");
  await offers("let x = Belt.Map.Int.‸", "fromArray");
  await offers("let s = string_of_i‸", "string_of_int");
});
