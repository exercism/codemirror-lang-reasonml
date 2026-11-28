import {
  Completion,
  CompletionContext,
  CompletionResult,
  CompletionSource,
  completeFromList,
  ifNotIn,
  snippetCompletion as snip,
} from "@codemirror/autocomplete";
import { syntaxTree } from "@codemirror/language";
import { Text } from "@codemirror/state";
import { NodeWeakMap, SyntaxNode } from "@lezer/common";
import { moduleMembers, topModules } from "./modules";

/// Snippets for the constructs people write most often in ReasonML.
export const snippets: readonly Completion[] = [
  snip("let ${name} = ${value};", { label: "let", detail: "binding", type: "keyword" }),
  snip("let ${name} = (${args}) => {\n\t${}\n};", { label: "let", detail: "function", type: "keyword" }),
  snip("let rec ${name} = (${args}) => {\n\t${}\n};", {
    label: "let rec",
    detail: "recursive function",
    type: "keyword",
  }),
  snip("switch (${expression}) {\n| ${pattern} => ${}\n| _ => ${}\n}", {
    label: "switch",
    detail: "match on a value",
    type: "keyword",
  }),
  snip("if (${condition}) {\n\t${}\n}", { label: "if", detail: "block", type: "keyword" }),
  snip("if (${condition}) {\n\t${}\n} else {\n\t${}\n}", { label: "if", detail: "/ else", type: "keyword" }),
  snip("type ${name} = {\n\t${field}: ${type},\n};", { label: "type", detail: "record", type: "keyword" }),
  snip("type ${name} =\n\t| ${Constructor}\n\t| ${Other}(${type});", {
    label: "type",
    detail: "variant",
    type: "keyword",
  }),
  snip("module ${Name} = {\n\t${}\n};", { label: "module", detail: "definition", type: "keyword" }),
  snip("module type ${Name} = {\n\t${}\n};", { label: "module type", detail: "signature", type: "keyword" }),
  snip("fun\n| ${pattern} => ${}\n| _ => ${}", { label: "fun", detail: "match on the argument", type: "keyword" }),
  snip("(${args}) => ${}", { label: "fun", detail: "arrow function", type: "keyword" }),
  snip("for (${i} in ${0} to ${n}) {\n\t${}\n}", { label: "for", detail: "loop", type: "keyword" }),
  snip("while (${condition}) {\n\t${}\n}", { label: "while", detail: "loop", type: "keyword" }),
  snip("try (${expression}) {\n| ${exception} => ${}\n}", { label: "try", detail: "catch exceptions", type: "keyword" }),
  snip("exception ${Name}(${type});", { label: "exception", detail: "definition", type: "keyword" }),
];

const keywords = [
  "and", "as", "assert", "constraint", "downto", "else", "exception", "external", "false", "for",
  "fun", "if", "in", "include", "lazy", "let", "module", "mutable", "nonrec", "of", "open",
  "private", "rec", "switch", "to", "true", "try", "type", "when", "while", "with",
  "mod", "land", "lor", "lxor", "lsl", "lsr", "asr",
].map((label) => ({ label, type: "keyword" }));

const values = [
  "print_endline", "print_string", "print_int", "print_float", "print_newline", "string_of_int",
  "int_of_string", "int_of_string_opt", "string_of_float", "float_of_string", "float_of_int",
  "int_of_float", "string_of_bool", "bool_of_string", "char_of_int", "int_of_char", "float",
  "truncate", "ignore", "fst", "snd", "failwith", "invalid_arg", "raise", "ref", "incr", "decr",
  "not", "abs", "abs_float", "min", "max", "compare", "succ", "pred", "sqrt", "exp", "log",
  "log10", "floor", "ceil", "max_int", "min_int", "infinity", "nan",
].map((label) => ({ label, type: "function" }));

const types = [
  "int", "float", "string", "char", "bool", "unit", "list", "array", "option", "result", "exn",
  "ref", "lazy_t", "int32", "int64",
].map((label) => ({ label, type: "type" }));

const constants = [
  "Some", "None", "Ok", "Error", "Not_found", "Invalid_argument", "Failure", "Division_by_zero",
  "Exit", "End_of_file",
].map((label) => ({ label, type: "constant" }));

const modules = topModules.map((label) => ({ label, type: "namespace" }));

// Completion says nothing inside these nodes.
const dontComplete = ["String", "QuotedString", "Char", "Escape", "LineComment", "BlockComment"];

const Identifier = /^[\w']*$/;

function afterDot(context: CompletionContext) {
  const word = context.matchBefore(/[\w']*/);
  const start = word ? word.from : context.pos;
  return context.state.sliceDoc(start - 1, start) == ".";
}

const globals = completeFromList([...snippets, ...keywords, ...values, ...types, ...constants, ...modules]);

/// Completes keywords, snippets, the built-in values, types and constructors,
/// and the standard modules. After a dot, only a module's members fit, so it
/// offers nothing there.
export const reasonCompletion: CompletionSource = ifNotIn(dontComplete, (context) =>
  afterDot(context) ? null : globals(context),
);

// Every node here opens a scope. The names it binds are visible inside it and
// nowhere else.
const ScopeNodes = new Set([
  "Program",
  "Block",
  "ModuleBody",
  "ModuleTypeBody",
  "ArrowFunction",
  "FunctionBinding",
  "MatchCase",
  "ForExpression",
]);

type Def = (node: SyntaxNode, type: string) => void;

// These parts of a pattern bind nothing: type annotations, guards and module
// names.
const notPattern = new Set([
  "TypeAnnotation", "TypeName", "QualifiedType", "TypeApplication", "TupleType", "FunctionType",
  "Guard", "ModulePrefix", "Constructor",
]);

function patternVariables(node: SyntaxNode, def: Def) {
  if (node.name == "VariableDefinition") {
    def(node, "variable");
  } else if (node.name == "FieldPattern") {
    // `{name, age: a}` binds `name`, because no pattern follows it, and `a`.
    const colon = node.getChild(":");
    if (colon) {
      for (let ch = colon.nextSibling; ch; ch = ch.nextSibling) patternVariables(ch, def);
    } else {
      const name = node.getChild("PropertyName");
      if (name) def(name, "variable");
    }
  } else if (!notPattern.has(node.name)) {
    // A parameter's default value comes after `=` and binds nothing.
    for (let ch = node.firstChild; ch && ch.name != "="; ch = ch.nextSibling) patternVariables(ch, def);
  }
}

function parameters(list: SyntaxNode, def: Def) {
  for (let param = list.firstChild; param; param = param.nextSibling) {
    if (param.name == "Parameter") {
      patternVariables(param, def);
    } else if (param.name == "LabeledParameter") {
      // `~name` binds `name`, and `~name as n` binds `n`.
      const alias = param.getChild("as");
      if (alias) {
        for (let ch = alias.nextSibling; ch && ch.name != "TypeAnnotation" && ch.name != "="; ch = ch.nextSibling)
          patternVariables(ch, def);
      } else {
        const label = param.getChild("LabelDefinition");
        if (label) def(label, "variable");
      }
    }
  }
}

function isFunction(value: SyntaxNode | null) {
  return value != null && (value.name == "ArrowFunction" || value.name == "FunExpression");
}

function letNames(node: SyntaxNode, def: Def) {
  for (const binding of node.getChildren("FunctionBinding")) {
    const name = binding.getChild("VariableDefinition");
    if (name) def(name, "function");
  }
  for (const binding of node.getChildren("Binding")) {
    const first = binding.firstChild;
    // `let compare: (t, t) => int` names a function by its type annotation.
    const annotated = first?.name == "ConstraintPattern" ? first : null;
    const name = annotated ? annotated.firstChild : first;
    if (name && name.name == "VariableDefinition") {
      const eq = binding.getChild("=");
      const value = eq ? eq.nextSibling : null;
      const typed = (annotated || binding).getChild("FunctionType");
      def(name, isFunction(value) || typed ? "function" : "variable");
    } else {
      for (let ch = first; ch && ch.name != "=" && ch.name != ":"; ch = ch.nextSibling) patternVariables(ch, def);
    }
  }
}

function typeNames(node: SyntaxNode, def: Def) {
  for (let ch = node.firstChild; ch; ch = ch.nextSibling) {
    switch (ch.name) {
      case "TypeDefinition":
        def(ch, "type");
        break;
      case "ConstructorDefinition":
        def(ch, "constant");
        break;
      case "PropertyDefinition":
        if (node.name == "FieldDeclaration") def(ch, "property");
        break;
      case "TypeBinding":
      case "VariantDeclaration":
      case "ConstructorDeclaration":
      case "RecordDeclaration":
      case "FieldDeclaration":
        typeNames(ch, def);
        break;
    }
  }
}

// What an item declares into the scope around it.
const gatherers: { [name: string]: (node: SyntaxNode, def: Def) => void } = {
  LetDeclaration: letNames,
  TypeDeclaration: typeNames,
  ExceptionDeclaration(node, def) {
    const name = node.getChild("ConstructorDefinition");
    if (name) def(name, "constant");
  },
  ModuleDeclaration(node, def) {
    for (const name of node.getChildren("ModuleDefinition")) def(name, "namespace");
  },
  ModuleTypeDeclaration(node, def) {
    const name = node.getChild("ModuleDefinition");
    if (name) def(name, "namespace");
  },
  ExternalDeclaration(node, def) {
    const name = node.getChild("VariableDefinition");
    if (name) def(name, "function");
  },
};

type Declared = { from: number; option: Completion };

const cache = new NodeWeakMap<readonly Declared[]>();

// The names declared by the items directly inside a scope. Each one keeps the
// start of its item, because a name can be used only after its item starts.
function declaredIn(doc: Text, node: SyntaxNode): readonly Declared[] {
  const cached = cache.get(node);
  if (cached) return cached;
  const found: Declared[] = [];
  for (let ch = node.firstChild; ch; ch = ch.nextSibling) {
    const gather = gatherers[ch.name];
    const from = ch.from;
    if (gather) gather(ch, (n, type) => found.push({ from, option: { label: doc.sliceString(n.from, n.to), type } }));
  }
  cache.set(node, found);
  return found;
}

// The names a scope node binds for itself, such as a function's parameters.
function ownBindings(node: SyntaxNode, def: Def) {
  switch (node.name) {
    case "ArrowFunction":
    case "FunctionBinding": {
      const list = node.getChild("ParamList");
      if (list) parameters(list, def);
      else if (node.name == "ArrowFunction") {
        const single = node.getChild("VariableDefinition");
        if (single) def(single, "variable");
      }
      break;
    }
    case "MatchCase":
      for (let ch = node.firstChild; ch && ch.name != "Guard" && ch.name != "=>"; ch = ch.nextSibling)
        patternVariables(ch, def);
      break;
    case "ForExpression":
      for (let ch = node.firstChild; ch && ch.name != "in"; ch = ch.nextSibling) patternVariables(ch, def);
      break;
  }
}

/// Completes the names declared in the file that are in scope at the cursor:
/// values, functions, types, constructors, record fields and modules declared
/// before it, and the parameters and pattern variables around it.
export const localCompletionSource: CompletionSource = ifNotIn(
  dontComplete,
  (context: CompletionContext): CompletionResult | null => {
    const word = context.matchBefore(/[\w']+/);
    if (!word && !context.explicit) return null;
    if (afterDot(context)) return null;
    const doc = context.state.doc;
    const options: Completion[] = [];
    const seen = new Set<string>();
    const add = (option: Completion) => {
      if (!option.label || option.label == word?.text || seen.has(option.label)) return;
      seen.add(option.label);
      options.push(option);
    };
    const def: Def = (n, type) => add({ label: doc.sliceString(n.from, n.to), type });
    const inner = syntaxTree(context.state).resolveInner(context.pos, -1);
    for (let node: SyntaxNode | null = inner; node; node = node.parent) {
      if (!ScopeNodes.has(node.name)) continue;
      ownBindings(node, def);
      for (const { from, option } of declaredIn(doc, node)) if (from < context.pos) add(option);
    }
    return { options, from: word ? word.from : context.pos, validFor: Identifier };
  },
);

// The modules declared in the file, by path, with the names their bodies
// declare.
function fileModules(doc: Text, top: SyntaxNode) {
  const found: { [path: string]: Completion[] } = {};
  const walk = (body: SyntaxNode, prefix: string) => {
    for (const decl of body.getChildren("ModuleDeclaration")) {
      const name = decl.getChild("ModuleDefinition");
      const inner = decl.getChild("ModuleBody");
      if (!name || !inner) continue;
      const path = prefix + doc.sliceString(name.from, name.to);
      found[path] = declaredIn(doc, inner).map((d) => d.option);
      walk(inner, path + ".");
    }
  };
  walk(top, "");
  return found;
}

/// Completes the members of a module after its name and a dot, such as
/// `List.map` or `Js.String.split`, for the standard modules and the modules
/// declared in the file.
export const moduleCompletionSource: CompletionSource = ifNotIn(
  dontComplete,
  (context: CompletionContext): CompletionResult | null => {
    const match = context.matchBefore(/(?:[A-Z][\w']*\.)+[\w']*/);
    if (!match) return null;
    const lastDot = match.text.lastIndexOf(".");
    const path = match.text.slice(0, lastDot);
    const local = fileModules(context.state.doc, syntaxTree(context.state).topNode)[path];
    const known = moduleMembers[path];
    if (!local && !known) return null;
    const options: Completion[] = [...(local || [])];
    if (known)
      for (const label of known) options.push({ label, type: /^[A-Z]/.test(label) ? "namespace" : "function" });
    return { options, from: match.from + lastDot + 1, validFor: Identifier };
  },
);
