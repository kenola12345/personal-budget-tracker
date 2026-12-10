import { createCategorySchema, idParamSchema, updateCategorySchema } from "@template/shared";
import type { RequestHandler } from "express";

import { getValidated } from "../middleware/validate.js";
import * as categories from "../services/categories.service.js";

export const list: RequestHandler = async (req, res) => {
  res.json({ data: await categories.listCategories(req.user?.id ?? "") });
};

export const create: RequestHandler = async (req, res) => {
  const input = getValidated(req, "body", createCategorySchema);
  res.status(201).json({ data: await categories.createCategory(req.user?.id ?? "", input) });
};

export const update: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  const input = getValidated(req, "body", updateCategorySchema);
  res.json({ data: await categories.updateCategory(req.user?.id ?? "", id, input) });
};

export const remove: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  await categories.deleteCategory(req.user?.id ?? "", id);
  res.status(204).end();
};
