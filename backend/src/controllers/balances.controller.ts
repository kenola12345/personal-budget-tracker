import { CURRENCIES, type CurrencyCode, type CurrencyInfo } from "@template/shared";
import type { RequestHandler } from "express";

import * as balances from "../services/balances.service.js";

export const summary: RequestHandler = async (req, res) => {
  res.json({ data: await balances.getSummary(req.user?.id ?? "") });
};

/** Static list: symbol formatting is done by the client with Intl; decimals come from shared. */
export const currencies: RequestHandler = (_req, res) => {
  const data: CurrencyInfo[] = (Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => ({
    code,
    decimals: CURRENCIES[code].decimals,
  }));
  res.json({ data });
};
