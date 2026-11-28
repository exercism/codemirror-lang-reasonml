// Generates src/modules.ts from the interface files that bs-platform 9 ships in
// lib/ocaml. That is the compiler the ReasonML track builds with, so the lists
// match what a solution can call: OCaml 4.06's standard library, Js and Belt.
//
// Usage: node scripts/generate-modules.mjs <path to an unpacked bs-platform@9 package>
// Example: npm pack bs-platform@9 && tar xzf bs-platform-9.0.2.tgz
//          node scripts/generate-modules.mjs package
//
// The files are in OCaml syntax, so this script turns each type into Reason
// syntax: `'a list -> ('a -> bool) -> int` becomes `(list('a), 'a => bool) => int`.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const pkg = process.argv[2];
if (!pkg) {
  console.error("Usage: node scripts/generate-modules.mjs <bs-platform package dir>");
  process.exit(1);
}
const lib = path.join(pkg, "lib", "ocaml");
const version = JSON.parse(fs.readFileSync(path.join(pkg, "package.json"), "utf8")).version;

// The standard modules a solution names directly. Js and Belt bring their
// submodules with them.
const stdlib = [
  "List", "Array", "String", "Char", "Bytes", "Hashtbl", "Printf", "Buffer", "Map", "Set",
  "Int32", "Int64", "Lazy", "Queue", "Stack", "Random", "Sys", "Format", "Uchar",
];
const roots = [...stdlib, "Js", "Belt"];

// Belt's modules, which solutions use after `open Belt`.
const beltAliases = ["Option", "Result", "Int", "Float"];

function fileFor(module) {
  const base = module[0].toLowerCase() + module.slice(1);
  for (const ext of [".mli", ".ml"]) {
    const file = path.join(lib, base + ext);
    if (fs.existsSync(file)) return file;
  }
  return null;
}

// Comments and string contents could hold anything, including `end` or `val`,
// so they go before anything else reads the text. Comments nest.
function stripCommentsAndStrings(text) {
  let out = "";
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (text.startsWith("(*", i) && text[i + 2] != ")") {
      depth++;
      i++;
    } else if (depth && text.startsWith("*)", i)) {
      depth--;
      i++;
    } else if (depth) {
      if (ch == "\n") out += "\n";
      if (ch == '"') i = skipString(text, i);
    } else if (ch == '"') {
      const end = skipString(text, i);
      out += text.slice(i, end + 1);
      i = end;
    } else if (ch == "'" && text[i + 2] == "'") {
      out += "'_'";
      i += 2;
    } else if (ch == "'" && text[i + 1] == "\\") {
      const end = text.indexOf("'", i + 2);
      out += "'_'";
      i = end;
    } else out += ch;
  }
  return out;
}

function skipString(text, i) {
  for (let j = i + 1; j < text.length; j++) {
    if (text[j] == "\\") j++;
    else if (text[j] == '"') return j;
  }
  return text.length;
}

// The items at the top level of a file, each starting with its keyword at the
// left margin. Anything inside a `sig`, `struct` or `object` is skipped.
function topItems(text) {
  const items = [];
  let depth = 0;
  let current = null;
  for (const line of text.split("\n")) {
    const start = /^(val|external|let|module|type|exception|include|open|class)\b/.exec(line);
    if (start && depth == 0) {
      current = { keyword: start[1], text: line };
      items.push(current);
    } else if (current && depth == 0) current.text += "\n" + line;
    for (const word of line.match(/\b(sig|struct|object|begin|end)\b/g) || [])
      depth = Math.max(0, depth + (word == "end" ? -1 : 1));
  }
  return items;
}

// Types

function tokenize(text) {
  const tokens = [];
  const re = /\s*(->|@U|'[A-Za-z_][\w']*|#?[A-Za-z_][\w']*(?:\.[A-Za-z_][\w']*)*|\[[^\]]*\]|<[^>]*>|[()*,?:._])/y;
  let m;
  re.lastIndex = 0;
  while (re.lastIndex < text.length && (m = re.exec(text))) tokens.push(m[1]);
  return tokens;
}

function parseType(text) {
  const tokens = tokenize(text);
  let pos = 0;
  const peek = (o = 0) => tokens[pos + o];
  const next = () => tokens[pos++];

  function typ() {
    // `'a 'b. type` names the type variables of a polymorphic type.
    let p = pos;
    while (tokens[p] && tokens[p].startsWith("'")) p++;
    if (p > pos && tokens[p] == ".") pos = p + 1;
    return arrow();
  }

  function arrow() {
    let label = null;
    let optional = false;
    if (peek() == "?" && peek(2) == ":") {
      optional = true;
      label = peek(1);
      pos += 3;
    } else if (/^[a-z_][\w']*$/.test(peek() || "") && peek(1) == ":") {
      label = peek();
      pos += 2;
    }
    const param = tuple();
    if (peek() == "->") {
      next();
      const rest = arrow();
      const params = [{ label, optional, type: param }];
      if (rest.kind == "arrow" && !rest.parenthesized) return { kind: "arrow", params: [...params, ...rest.params], ret: rest.ret };
      return { kind: "arrow", params, ret: rest };
    }
    return param;
  }

  function tuple() {
    const items = [app()];
    while (peek() == "*") {
      next();
      items.push(app());
    }
    return items.length == 1 ? items[0] : { kind: "tuple", items };
  }

  function app() {
    let t = atom();
    for (;;) {
      const tok = peek();
      if (tok == "as") {
        pos += 2;
      } else if (tok && /^[A-Za-z_]/.test(tok) && tok != "as") {
        next();
        t = { kind: "app", name: tok, args: t.kind == "list" ? t.items : [t] };
      } else break;
    }
    if (t.kind == "list") return { kind: "tuple", items: t.items };
    return t;
  }

  function atom() {
    const tok = next();
    if (tok == "(") {
      const items = [typ()];
      while (peek() == ",") {
        next();
        items.push(typ());
      }
      let uncurried = false;
      if (peek() == "@U") {
        next();
        uncurried = true;
      }
      next(); // ")"
      if (items.length > 1) return { kind: "list", items };
      const inner = items[0];
      if (inner.kind == "arrow") return { ...inner, parenthesized: true, uncurried };
      return inner;
    }
    if (tok == undefined) return { kind: "name", text: "_" };
    if (tok.startsWith("[")) return { kind: "name", text: tok.replace(/`/g, "#").replace(/\s+/g, " ") };
    if (tok.startsWith("<")) return { kind: "name", text: "{." + tok.slice(1, -1).replace(/\s+/g, " ") + "}" };
    return { kind: "name", text: tok };
  }

  return typ();
}

function render(t) {
  switch (t.kind) {
    case "name":
      return t.text;
    case "tuple":
      return "(" + t.items.map(render).join(", ") + ")";
    case "app":
      return t.name + "(" + t.args.map(render).join(", ") + ")";
    case "arrow": {
      const params = t.params.map((p) => {
        const type = render(p.type);
        if (!p.label) return type;
        return "~" + p.label + ": " + type + (p.optional ? "=?" : "");
      });
      const ret = render(t.ret);
      const single = t.params.length == 1 && !t.params[0].label && t.params[0].type.kind != "arrow" &&
        t.params[0].type.kind != "tuple" && !t.uncurried;
      if (single) return params[0] + " => " + ret;
      return "(" + (t.uncurried ? ". " : "") + params.join(", ") + ") => " + ret;
    }
  }
}

// A `[@@bs.send.pipe: t]` external takes the value it works on as its last
// argument, so `Js.String.split` has the type `(t, t) => array(t)`.
function toReason(typeText, pipe) {
  const cleaned = typeText
    .replace(/\[@bs\]/g, " @U ")
    .replace(/\[@[^\]]*\]/g, " ");
  let t = parseType(cleaned);
  if (pipe) {
    const self = parseType(pipe.replace(/\bas\s+'\w+/, ""));
    const params = t.kind == "arrow" ? [...t.params] : [];
    const ret = t.kind == "arrow" ? t.ret : t;
    params.push({ label: null, optional: false, type: self });
    t = { kind: "arrow", params, ret };
  }
  return render(t)
    .replace(/'this\b/g, pipe ? render(parseType(pipe.replace(/\bas\s+'\w+/, ""))) : "'this")
    .replace(/\s+/g, " ");
}

// Members

function membersOf(module, seen = new Set()) {
  const file = fileFor(module);
  if (!file || seen.has(file)) return { members: [], aliases: {} };
  seen.add(file);
  const text = stripCommentsAndStrings(fs.readFileSync(file, "utf8"));
  const members = [];
  const aliases = {};
  for (const item of topItems(text)) {
    const body = item.text;
    if (/\[@@(ocaml\.)?deprecated|\[@@bs\.deprecated/.test(body)) continue;
    if (item.keyword == "module") {
      const m = /^module\s+(?:type\s+)?([A-Z][\w']*)\s*(=\s*([A-Z][\w']*)\s*$)?/m.exec(body);
      if (!m) continue;
      if (m[3]) aliases[m[1]] = m[3];
      members.push({ name: m[1], type: "" });
    } else if (item.keyword == "val" || item.keyword == "external") {
      const m = /^(?:val|external)\s+([a-z_][\w']*|\(\s*[^)]+\))\s*:([\s\S]*)$/.exec(body);
      if (!m) continue;
      const name = m[1];
      if (name.startsWith("(")) continue;
      let typeText = m[2];
      if (item.keyword == "external") typeText = typeText.replace(/=\s*"[\s\S]*$/, "");
      typeText = typeText.replace(/\[@@[\s\S]*$/, "");
      const pipe = /\[@@bs\.send\.pipe\s*:\s*([^\]]*)\]/.exec(body);
      members.push({ name, type: toReason(typeText, pipe ? pipe[1] : null) });
    } else if (item.keyword == "let") {
      const m = /^let\s+(?:rec\s+)?([a-z][\w']*)\s*(?::([^=]*))?=/.exec(body);
      if (m) members.push({ name: m[1], type: m[2] ? toReason(m[2], null) : "" });
    }
  }
  // `keepMapU` is the uncurried twin of `keepMap`, which solutions use.
  const names = new Set(members.map((m) => m.name));
  const kept = [];
  const added = new Set();
  for (const m of members) {
    if (/U$/.test(m.name) && names.has(m.name.slice(0, -1))) continue;
    if (added.has(m.name)) continue;
    added.add(m.name);
    kept.push(m);
  }
  return { members: kept, aliases };
}

const result = {};
function collect(pathName, module) {
  const { members, aliases } = membersOf(module);
  // Some modules hold only types, or only deprecated values. They have
  // nothing to complete.
  if (members.length) result[pathName] = members.map((m) => [m.name, m.type]);
  for (const [name, target] of Object.entries(aliases)) collect(pathName + "." + name, target);
}
for (const root of roots) collect(root, root);
for (const name of beltAliases) result[name] = result["Belt." + name];
const pervasives = membersOf("Pervasives").members
  .filter((m) => /^[a-z]/.test(m.name))
  .map((m) => [m.name, m.type]);

const here = path.dirname(fileURLToPath(import.meta.url));
const out = `// Generated by scripts/generate-modules.mjs from bs-platform ${version}. Don't edit by hand.
// Each module maps to its members, as [name, type] pairs. A submodule has an
// empty type. \`Option\`, \`Result\`, \`Int\` and \`Float\` are Belt's modules,
// which solutions use after \`open Belt\`.

export const moduleMembers: { [path: string]: readonly (readonly [string, string])[] } = ${JSON.stringify(result, null, 0)};

/// The values every module can use without a prefix.
export const pervasives: readonly (readonly [string, string])[] = ${JSON.stringify(pervasives)};

/// The modules a solution can name without opening anything.
export const topModules: readonly string[] = ${JSON.stringify(roots)};
`;
fs.writeFileSync(path.join(here, "..", "src", "modules.ts"), out);
for (const [name, members] of Object.entries(result)) console.log(`${name}: ${members.length}`);
console.log(`Pervasives: ${pervasives.length}`);
