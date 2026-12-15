import { createBudgetSchema, idParamSchema, updateBudgetSchema } from "@template/shared";
import type { RequestHandler } from "express";

import { getValidated } from "../middleware/validate.js";
import * as budgets from "../services/budgets.service.js";

const uid = (req: Parameters<RequestHandler>[0]): string => req.user?.id ?? "";

export const progress: RequestHandler = async (req, res) => {
  res.json({ data: await budgets.budgetProgress(uid(req)) });
};

export const create: RequestHandler = async (req, res) => {
  const input = getValidated(req, "body", createBudgetSchema);
  await budgets.createBudget(uid(req), input);
  res.status(201).json({ data: await budgets.budgetProgress(uid(req)) });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  const input = getValidated(req, "body", updateBudgetSchema);
  await budgets.updateBudget(uid(req), id, input);
  res.json({ data: await budgets.budgetProgress(uid(req)) });
};

export const remove: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  await budgets.deleteBudget(uid(req), id);
  res.status(204).end();
};
