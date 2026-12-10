import type { ParsedStatement } from "@template/shared";

import * as yokohamaVisa from "./yokohama-visa.js";

type Parser = { detect: (text: string) => boolean; parse: (text: string) => ParsedStatement };

/** Add a new statement format here (PayPay Card in Phase 7). The first parser whose detect() matches wins. */
const PARSERS: Parser[] = [yokohamaVisa];

export function parseStatement(text: string): ParsedStatement | null {
  const parser = PARSERS.find((p) => p.detect(text));
  return parser ? parser.parse(text) : null;
}
