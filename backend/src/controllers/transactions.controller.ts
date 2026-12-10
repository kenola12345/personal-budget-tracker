import {
  createTransactionSchema,
  idParamSchema,
  listTransactionsQuerySchema,
  updateTransactionSchema,
} from "@template/shared";
import type { RequestHandler } from "express";

import { getValidated } from "../middleware/validate.js";
import * as transactions from "../services/transactions.service.js";

export const list: RequestHandler = async (req, res) => {
  const query = getValidated(req, "query", listTransactionsQuerySchema);
  res.json({ data: await transactions.listTransactions(req.user?.id ?? "", query) });
};

export const create: RequestHandler = async (req, res) => {
  const input = getValidated(req, "body", createTransactionSchema);
  res.status(201).json({ data: await transactions.createTransaction(req.user?.id ?? "", input) });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  const input = getValidated(req, "body", updateTransactionSchema);
  res.json({ data: await transactions.updateTransaction(req.user?.id ?? "", id, input) });
};

export const remove: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  await transactions.deleteTransaction(req.user?.id ?? "", id);
  res.status(204).end();
};
