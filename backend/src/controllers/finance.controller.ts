import {
  createAccountSchema,
  createExpenseSchema,
  createIncomeSchema,
  idParamSchema,
  importSchema,
  monthQuerySchema,
  updateAccountSchema,
  updateExpenseSchema,
  updateIncomeSchema,
} from "@template/shared";
import type { Request, RequestHandler } from "express";

import { AppError } from "../errors/AppError.js";
import { todayJst } from "../lib/dates.js";
import { getValidated } from "../middleware/validate.js";
import * as accounts from "../services/accounts.service.js";
import * as expenses from "../services/expenses.service.js";
import * as imports from "../services/imports.service.js";
import * as incomes from "../services/incomes.service.js";
import { overview } from "../services/overview.service.js";

function uid(req: Request): string {
  if (!req.user) throw new AppError("UNAUTHENTICATED", "Please log in");
  return req.user.id;
}
const monthOf = (req: Request): string =>
  getValidated(req, "query", monthQuerySchema).month ?? todayJst().slice(0, 7);

export const getOverview: RequestHandler = async (req, res) => {
  res.json({ data: await overview(uid(req), getValidated(req, "query", monthQuerySchema).month) });
};

// ---- accounts ----
export const listAccounts: RequestHandler = async (req, res) => {
  res.json({ data: await accounts.listAccounts(uid(req)) });
};
export const createAccount: RequestHandler = async (req, res) => {
  const input = getValidated(req, "body", createAccountSchema);
  res.status(201).json({ data: await accounts.createAccount(uid(req), input) });
};
export const updateAccount: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  const input = getValidated(req, "body", updateAccountSchema);
  res.json({ data: await accounts.updateAccount(uid(req), id, input) });
};
export const deleteAccount: RequestHandler = async (req, res) => {
  await accounts.deleteAccount(uid(req), getValidated(req, "params", idParamSchema).id);
  res.status(204).end();
};

// ---- spending ----
export const listExpenses: RequestHandler = async (req, res) => {
  res.json({ data: await expenses.listExpenses(uid(req), monthOf(req)) });
};
export const createExpense: RequestHandler = async (req, res) => {
  const input = getValidated(req, "body", createExpenseSchema);
  res.status(201).json({ data: await expenses.createExpense(uid(req), input) });
};
export const updateExpense: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  const input = getValidated(req, "body", updateExpenseSchema);
  res.json({ data: await expenses.updateExpense(uid(req), id, input) });
};
export const deleteExpense: RequestHandler = async (req, res) => {
  await expenses.deleteExpense(uid(req), getValidated(req, "params", idParamSchema).id);
  res.status(204).end();
};
export const importStatement: RequestHandler = async (req, res) => {
  const { text } = getValidated(req, "body", importSchema);
  res.status(201).json({ data: await imports.importStatement(uid(req), text) });
};

// ---- income ----
export const listIncomes: RequestHandler = async (req, res) => {
  res.json({ data: await incomes.listIncomes(uid(req), monthOf(req)) });
};
export const createIncome: RequestHandler = async (req, res) => {
  const input = getValidated(req, "body", createIncomeSchema);
  res.status(201).json({ data: await incomes.createIncome(uid(req), input) });
};
export const updateIncome: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  const input = getValidated(req, "body", updateIncomeSchema);
  res.json({ data: await incomes.updateIncome(uid(req), id, input) });
};
export const deleteIncome: RequestHandler = async (req, res) => {
  await incomes.deleteIncome(uid(req), getValidated(req, "params", idParamSchema).id);
  res.status(204).end();
};
