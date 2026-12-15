// Finds likely subscriptions in a list of past charges. Pure: no database, so it is easy to test.

export type Charge = {
  merchant: string;
  /** YYYY-MM-DD */
  date: string;
  amount: number;
  currency: string;
  accountId: string;
};

export type Candidate = {
  key: string;
  name: string;
  amount: number;
  currency: string;
  accountId: string;
  lastChargedOn: string;
  previousAmount: number | null;
  months: number;
  known: boolean;
};

/** Well-known services; matched on the normalised (full-width -> half-width, upper-case) merchant. */
const KNOWN: RegExp[] = [
  /NETFLIX|ネットフリックス/,
  /SPOTIFY/,
  /AMAZON.{0,4}(PRIME|プライム)|アマゾン.{0,4}プライム/,
  /YOUTUBE\s*PREMIUM/,
  /ICLOUD/,
  /APPLE\.COM\/BILL|APPLE MUSIC/,
  /DISNEY/,
  /ADOBE/,
  /MICROSOFT\s*365|OFFICE\s*365/,
  /OPENAI|CHATGPT|ANTHROPIC|CLAUDE\.AI/,
];

/** "VONS #2154" and "VONS #9" are the same shop; case and width differences are ignored too. */
export function merchantKey(merchant: string): string {
  return merchant
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[#＃]\s*\d+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const SIMILAR = 0.1;

export function detectSubscriptions(charges: Charge[]): Candidate[] {
  const groups = new Map<string, Charge[]>();
  for (const c of charges) {
    const key = `${merchantKey(c.merchant)}|${c.currency}`;
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }

  const out: Candidate[] = [];
  for (const [compound, list] of groups) {
    const key = compound.slice(0, compound.lastIndexOf("|"));
    const sorted = [...list].sort((a, b) => b.date.localeCompare(a.date));
    const latest = sorted[0];
    if (!latest || key === "") continue;
    const known = KNOWN.some((re) => re.test(key));
    // "Similar amount in 2+ different months" for anything that is not a well-known service.
    const similarMonths = new Set(
      sorted
        .filter((c) => Math.abs(c.amount - latest.amount) <= latest.amount * SIMILAR)
        .map((c) => c.date.slice(0, 7)),
    );
    if (!known && similarMonths.size < 2) continue;

    const months = new Set(sorted.map((c) => c.date.slice(0, 7))).size;
    // The charge of the month before the latest one tells whether the price changed.
    const earlier = sorted.find((c) => c.date.slice(0, 7) < latest.date.slice(0, 7));
    out.push({
      key,
      name: latest.merchant,
      amount: latest.amount,
      currency: latest.currency,
      accountId: latest.accountId,
      lastChargedOn: latest.date,
      previousAmount: earlier && earlier.amount !== latest.amount ? earlier.amount : null,
      months,
      known,
    });
  }
  return out;
}

/** One month after `date`, clamped to the end of a shorter month. */
export function addOneMonth(date: string): string {
  const [y = 0, m = 0, d = 1] = date.split("-").map(Number);
  const [ny, nm] = m === 12 ? [y + 1, 1] : [y, m + 1];
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${String(ny)}-${String(nm).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}
