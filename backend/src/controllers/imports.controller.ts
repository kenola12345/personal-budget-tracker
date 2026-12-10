import {
  createCategoryRuleSchema,
  idParamSchema,
  importPreviewBodySchema,
  importSaveBodySchema,
} from "@template/shared";
import type { RequestHandler } from "express";

import { getValidated } from "../middleware/validate.js";
import * as rules from "../services/category-rules.service.js";
import * as imports from "../services/imports.service.js";

export const preview: RequestHandler = async (req, res) => {
  const input = getValidated(req, "body", importPreviewBodySchema);
  res.json({ data: await imports.previewImport(req.user?.id ?? "", input) });
};

export const save: RequestHandler = async (req, res) => {
  const input = getValidated(req, "body", importSaveBodySchema);
  res.status(201).json({ data: await imports.saveImport(req.user?.id ?? "", input) });
};

export const listRules: RequestHandler = async (req, res) => {
  res.json({ data: await rules.listRules(req.user?.id ?? "") });
};

export const createRule: RequestHandler = async (req, res) => {
  const input = getValidated(req, "body", createCategoryRuleSchema);
  res.status(201).json({ data: await rules.createRule(req.user?.id ?? "", input) });
};

export const removeRule: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  await rules.deleteRule(req.user?.id ?? "", id);
  res.status(204).end();
};
