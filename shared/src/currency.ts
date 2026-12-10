// Money is stored as integers in the currency's smallest unit (JPY = yen, USD = cents).
// The number of decimals per currency lives here so frontend and backend agree.
// No exchange rates anywhere: amounts are never converted between currencies.
export const CURRENCIES = {
  JPY: { decimals: 0 },
  USD: { decimals: 2 },
  EUR: { decimals: 2 },
  GBP: { decimals: 2 },
  KRW: { decimals: 0 },
  CNY: { decimals: 2 },
  AUD: { decimals: 2 },
  CAD: { decimals: 2 },
} as const;

export type CurrencyCode = keyof typeof CURRENCIES;

export const CURRENCY_CODES = Object.keys(CURRENCIES) as [CurrencyCode, ...CurrencyCode[]];
