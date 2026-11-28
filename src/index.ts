import { parser } from "./syntax.grammar";
import {
  LRLanguage,
  LanguageSupport,
  foldNodeProp,
  foldInside,
  indentNodeProp,
  delimitedIndent,
  continuedIndent,
} from "@codemirror/language";
import { styleTags, tags as t } from "@lezer/highlight";
import { reasonCompletion, localCompletionSource, moduleCompletionSource, snippets } from "./complete";

export const reasonmlLanguage = LRLanguage.define({
  name: "reasonml",
  parser: parser.configure({
    props: [
      indentNodeProp.add({
        "Block ModuleBody ModuleTypeBody RecordExpression RecordDeclaration RecordPattern ObjectType SwitchExpression TryExpression":
          delimitedIndent({ closing: "}" }),
        "ListExpression ListPattern PolyVariantType": delimitedIndent({ closing: "]" }),
        "ArrayExpression ArrayPattern": delimitedIndent({ closing: "|]" }),
        "Arguments ParamList TupleExpression TupleType ParenthesizedExpression TypeArguments":
          delimitedIndent({ closing: ")" }),
        "LetDeclaration TypeDeclaration ExternalDeclaration MatchCase": continuedIndent(),
      }),
      foldNodeProp.add({
        "Block ModuleBody ModuleTypeBody RecordExpression RecordDeclaration ListExpression ArrayExpression Arguments ParamList":
          foldInside,
        "SwitchExpression TryExpression"(node) {
          const open = node.getChild("{");
          return open ? { from: open.to, to: node.to - 1 } : null;
        },
        BlockComment(node) {
          return { from: node.from + 2, to: node.to - 2 };
        },
      }),
      styleTags({
        "let rec nonrec and type module open include external exception constraint": t.definitionKeyword,
        "if else switch when while for in to downto try fun": t.controlKeyword,
        "mutable private": t.modifier,
        "as of with unpack assert lazy": t.keyword,
        Boolean: t.bool,
        Number: t.number,
        String: t.string,
        QuotedString: t.special(t.string),
        Char: t.character,
        Escape: t.escape,
        LineComment: t.lineComment,
        BlockComment: t.blockComment,
        VariableName: t.variableName,
        VariableDefinition: t.definition(t.variableName),
        "CallExpression/VariableName CallExpression/QualifiedName/VariableName": t.function(t.variableName),
        "OperatorName OperatorDefinition": t.operator,
        TypeName: t.typeName,
        TypeDefinition: t.definition(t.typeName),
        TypeVariable: t.typeName,
        "Constructor PolyVariant": t.atom,
        ConstructorDefinition: t.definition(t.atom),
        "ModuleName ModulePrefix": t.namespace,
        ModuleDefinition: t.definition(t.namespace),
        PropertyName: t.propertyName,
        PropertyDefinition: t.definition(t.propertyName),
        "LabelName LabelDefinition": t.labelName,
        "AttributeName": t.annotation,
        "[@ [@@ [@@@ [% [%%": t.annotation,
        Wildcard: t.special(t.variableName),
        ArithOp: t.arithmeticOperator,
        LogicOp: t.logicOperator,
        CompareOp: t.compareOperator,
        "ConcatOp PipeOp CustomOp ^ ##": t.operator,
        "= := +=": t.definitionOperator,
        "=>": t.punctuation,
        "~ ?": t.modifier,
        "|": t.separator,
        "( )": t.paren,
        "[ ] [| |]": t.squareBracket,
        "{ }": t.brace,
        ". , ; :": t.separator,
        "... ..": t.punctuation,
      }),
    ],
  }),
  languageData: {
    commentTokens: { line: "//", block: { open: "/*", close: "*/" } },
    closeBrackets: { brackets: ["(", "[", "{", '"'] },
    indentOnInput: /^\s*(\}|\]|\)|\|)$/,
  },
});

/// ReasonML language support, with completion for keywords, snippets, the
/// standard library modules and the names declared in the file.
export function reasonml() {
  return new LanguageSupport(reasonmlLanguage, [
    reasonmlLanguage.data.of({ autocomplete: reasonCompletion }),
    reasonmlLanguage.data.of({ autocomplete: moduleCompletionSource }),
    reasonmlLanguage.data.of({ autocomplete: localCompletionSource }),
  ]);
}

export { parser, snippets, reasonCompletion, moduleCompletionSource, localCompletionSource };
