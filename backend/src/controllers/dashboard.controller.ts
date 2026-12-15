import {
  clearNetWorthQuerySchema,
  forecastQuerySchema,
  historyQuerySchema,
  layoutParamsSchema,
  layoutQuerySchema,
  monthlyReportQuerySchema,
  netWorthParamsSchema,
  saveLayoutSchema,
  setNetWorthSchema,
  trendQuerySchema,
} from "@template/shared";
import type { RequestHandler } from "express";

import { getValidated } from "../middleware/validate.js";
import * as layouts from "../services/layouts.service.js";
import * as reports from "../services/reports.service.js";

const uid = (req: Parameters<RequestHandler>[0]): string => req.user?.id ?? "";

export const getLayout: RequestHandler = async (req, res) => {
  const { page } = getValidated(req, "params", layoutParamsSchema);
  const { breakpoint } = getValidated(req, "query", layoutQuerySchema);
  res.json({ data: await layouts.getLayout(uid(req), page, breakpoint) });
};

export const saveLayout: RequestHandler = async (req, res) => {
  const { page } = getValidated(req, "params", layoutParamsSchema);
  const { breakpoint } = getValidated(req, "query", layoutQuerySchema);
  const input = getValidated(req, "body", saveLayoutSchema);
  res.json({ data: await layouts.saveLayout(uid(req), page, breakpoint, input) });
};

export const resetLayout: RequestHandler = async (req, res) => {
  const { page } = getValidated(req, "params", layoutParamsSchema);
  const { breakpoint } = getValidated(req, "query", layoutQuerySchema);
  await layouts.resetLayout(uid(req), page, breakpoint);
  res.status(204).end();
};

export const monthly: RequestHandler = async (req, res) => {
  const { month, currency } = getValidated(req, "query", monthlyReportQuerySchema);
  res.json({ data: await reports.monthlyReport(uid(req), month, currency) });
};

export const trend: RequestHandler = async (req, res) => {
  const { months, currency } = getValidated(req, "query", trendQuerySchema);
  res.json({ data: await reports.trendReport(uid(req), months, currency) });
};

export const history: RequestHandler = async (req, res) => {
  const { months, currency } = getValidated(req, "query", historyQuerySchema);
  res.json({ data: await reports.historyReport(uid(req), months, currency) });
};

export const setNetWorth: RequestHandler = async (req, res) => {
  const { month } = getValidated(req, "params", netWorthParamsSchema);
  const input = getValidated(req, "body", setNetWorthSchema);
  await reports.setNetWorth(uid(req), month, input);
  res.json({ data: { month, ...input } });
};

export const clearNetWorth: RequestHandler = async (req, res) => {
  const { month } = getValidated(req, "params", netWorthParamsSchema);
  const { currency } = getValidated(req, "query", clearNetWorthQuerySchema);
  await reports.clearNetWorth(uid(req), month, currency);
  res.json({ data: { month, currency } });
};

export const forecast: RequestHandler = async (req, res) => {
  const { currency, goal } = getValidated(req, "query", forecastQuerySchema);
  res.json({ data: await reports.monthForecast(uid(req), currency, goal) });
};
