import { groupInputSchema, idParamSchema } from "@template/shared";
import type { RequestHandler } from "express";

import { getValidated } from "../middleware/validate.js";
import * as groups from "../services/account-groups.service.js";

export const list: RequestHandler = async (req, res) => {
  res.json({ data: await groups.listGroups(req.user?.id ?? "") });
};

export const create: RequestHandler = async (req, res) => {
  const input = getValidated(req, "body", groupInputSchema);
  res.status(201).json({ data: await groups.createGroup(req.user?.id ?? "", input) });
};

export const rename: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  const input = getValidated(req, "body", groupInputSchema);
  res.json({ data: await groups.renameGroup(req.user?.id ?? "", id, input) });
};

export const remove: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  await groups.deleteGroup(req.user?.id ?? "", id);
  res.status(204).end();
};
