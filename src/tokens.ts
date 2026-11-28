import { ExternalTokenizer } from "@lezer/lr";
import { BlockComment, QuotedString, insertSemi } from "./syntax.grammar.terms";

const slash = 47,
  star = 42,
  braceL = 123,
  braceR = 125,
  bar = 124;

function isIdChar(ch: number) {
  return (ch >= 97 && ch <= 122) || ch == 95;
}

// Reason's block comments nest, so `/* a /* b */ c */` is one comment.
export const blockComment = new ExternalTokenizer((input) => {
  if (input.next != slash || input.peek(1) != star) return;
  input.advance(2);
  let depth = 1;
  for (let ch: number = input.next; ch >= 0; ch = input.next) {
    if (ch == slash && input.peek(1) == star) {
      depth++;
      input.advance(2);
    } else if (ch == star && input.peek(1) == slash) {
      input.advance(2);
      if (--depth == 0) break;
    } else input.advance();
  }
  input.acceptToken(BlockComment);
});

// A quoted string such as {|raw text|} or {j|Hello $name|j} ends at the bar
// and the same name that opened it, followed by a closing brace.
export const quotedString = new ExternalTokenizer(
  (input, stack) => {
    if (input.next != braceL || !stack.canShift(QuotedString)) return;
    let len = 1;
    while (isIdChar(input.peek(len))) len++;
    if (input.peek(len) != bar) return;
    const name: number[] = [];
    for (let i = 1; i < len; i++) name.push(input.peek(i));
    input.advance(len + 1);
    for (;;) {
      const ch: number = input.next;
      if (ch < 0) return;
      if (ch == bar) {
        let matches = true;
        for (let i = 0; i < name.length; i++)
          if (input.peek(i + 1) != name[i]) {
            matches = false;
            break;
          }
        if (matches && input.peek(name.length + 1) == braceR) {
          input.advance(name.length + 2);
          input.acceptToken(QuotedString);
          return;
        }
      }
      input.advance();
    }
  },
  { contextual: true },
);

// This runs only when the next token can't continue the current item. It ends
// the item there, as if a semicolon had been written.
export const insertSemicolon = new ExternalTokenizer(
  (input, stack) => {
    if (stack.canShift(insertSemi)) input.acceptToken(insertSemi);
  },
  { contextual: true, fallback: true },
);
