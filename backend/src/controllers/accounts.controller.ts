import {
  createAccountSchema,
  idParamSchema,
  recordBalanceSchema,
  reorderAccountsSchema,
  updateAccountSchema,
} from "@template/shared";
import type { RequestHandler } from "express";

import { getValidated } from "../middleware/validate.js";
import * as accounts from "../services/accounts.service.js";

// requireAuth runs before every handler here, so req.user is always set.
const uid = (req: Parameters<RequestHandler>[0]): string => req.user?.id ?? "";

export const list: RequestHandler = async (req, res) => {
  res.json({ data: await accounts.listAccounts(uid(req)) });
};

export const create: RequestHandler = async (req, res) => {
  const input = getValidated(req, "body", createAccountSchema);
  res.status(201).json({ data: await accounts.createAccount(uid(req), input) });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  const input = getValidated(req, "body", updateAccountSchema);
  res.json({ data: await accounts.updateAccount(uid(req), id, input) });
};

export const remove: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  await accounts.deleteAccount(uid(req), id);
  res.status(204).end();
};

export const reorder: RequestHandler = async (req, res) => {
  const input = getValidated(req, "body", reorderAccountsSchema);
  await accounts.reorderAccounts(uid(req), input);
  res.status(204).end();
};

export const recordBalance: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  const input = getValidated(req, "body", recordBalanceSchema);
  res.status(201).json({ data: await accounts.recordBalance(uid(req), id, input) });
};

export const balanceHistory: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  res.json({ data: await accounts.balanceHistory(uid(req), id) });
};
