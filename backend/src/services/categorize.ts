// Built-in auto-categorisation (first match wins). Pure and table-driven so it is easy to test.
// Matching is on the NFKC-normalised, upper-cased merchant. Values are the default category names
// created in categories.service; if the user renamed one, the suggestion is simply skipped.

const RULES: [needle: string, categoryName: string][] = [
  ["ネットフリックス", "Streaming"],
  ["NETFLIX", "Streaming"],
  ["SPOTIFY", "Streaming"],
  ["AMAZONプライム", "Memberships"],
  ["モバイルSUICA", "Train top-up"],
  ["LYFT", "Rideshare"],
  ["まいばすけっと", "Groceries"],
  ["TRADER JOE", "Groceries"],
  ["VONS", "Groceries"],
  ["7-ELEVEN", "Convenience store"],
  ["IN-N-OUT", "Eating out"],
  ["CHIPOTLE", "Eating out"],
  ["TACOS", "Eating out"],
  ["RESTAURANT", "Eating out"],
  ["COFFEE BEAN", "Café"],
  ["CDエナジー", "Utilities"],
  ["電力", "Utilities"],
  ["ガス", "Utilities"],
  ["水道", "Utilities"],
  ["自動車", "Car"],
  ["BARNES & NOBLE", "Books"],
];

export function builtInCategoryName(merchant: string): string | null {
  const text = merchant.normalize("NFKC").toUpperCase();
  const hit = RULES.find(([needle]) => text.includes(needle.normalize("NFKC").toUpperCase()));
  return hit ? hit[1] : null;
}

export type UserRule = { matchText: string; matchType: string; categoryId: string };

/** The user's own rules, already sorted by priority. An invalid regex is ignored, never thrown. */
export function userRuleCategoryId(merchant: string, rules: UserRule[]): string | null {
  const text = merchant.normalize("NFKC");
  for (const rule of rules) {
    if (rule.matchType === "regex") {
      try {
        if (new RegExp(rule.matchText, "i").test(text)) return rule.categoryId;
      } catch {
        continue;
      }
    } else if (text.toUpperCase().includes(rule.matchText.normalize("NFKC").toUpperCase())) {
      return rule.categoryId;
    }
  }
  return null;
}
