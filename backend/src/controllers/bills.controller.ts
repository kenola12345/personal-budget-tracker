import {
  changeRecurringSchema,
  createBillSchema,
  createRecurringSchema,
  idParamSchema,
  listBillsQuerySchema,
  payBillSchema,
  recurringMonthParamsSchema,
  setOverrideSchema,
  statementsQuerySchema,
  updateBillSchema,
  updateRecurringSchema,
} from "@template/shared";
import type { RequestHandler } from "express";

import { getValidated } from "../middleware/validate.js";
import * as bills from "../services/bills.service.js";
import * as recurring from "../services/recurring.service.js";
import * as statements from "../services/statements.service.js";

const uid = (req: Parameters<RequestHandler>[0]): string => req.user?.id ?? "";

export const listBills: RequestHandler = async (req, res) => {
  const { status } = getValidated(req, "query", listBillsQuerySchema);
  res.json({ data: await bills.listBills(uid(req), status) });
};

export const payBill: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  const input = getValidated(req, "body", payBillSchema);
  res.json({ data: await bills.payBill(uid(req), id, input) });
};

export const listRecurring: RequestHandler = async (req, res) => {
  res.json({ data: await recurring.listRecurring(uid(req)) });
};

export const createRecurring: RequestHandler = async (req, res) => {
  const input = getValidated(req, "body", createRecurringSchema);
  res.status(201).json({ data: await recurring.createRecurring(uid(req), input) });
};

export const updateRecurring: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  const input = getValidated(req, "body", updateRecurringSchema);
  res.json({ data: await recurring.updateRecurring(uid(req), id, input) });
};

export const removeRecurring: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  await recurring.deleteRecurring(uid(req), id);
  res.status(204).end();
};

export const updateBill: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  const input = getValidated(req, "body", updateBillSchema);
  res.json({ data: await bills.updateBill(uid(req), id, input) });
};

export const listStatements: RequestHandler = async (req, res) => {
  const query = getValidated(req, "query", statementsQuerySchema);
  res.json({ data: await statements.statementsOverview(uid(req), query) });
};

export const changeRecurring: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  const input = getValidated(req, "body", changeRecurringSchema);
  res.status(201).json({ data: await recurring.changeRecurring(uid(req), id, input) });
};

export const setOverride: RequestHandler = async (req, res) => {
  const { id, month } = getValidated(req, "params", recurringMonthParamsSchema);
  const input = getValidated(req, "body", setOverrideSchema);
  res.json({ data: await recurring.setOverride(uid(req), id, month, input) });
};

export const clearOverride: RequestHandler = async (req, res) => {
  const { id, month } = getValidated(req, "params", recurringMonthParamsSchema);
  res.json({ data: await recurring.clearOverride(uid(req), id, month) });
};

export const createBill: RequestHandler = async (req, res) => {
  const input = getValidated(req, "body", createBillSchema);
  res.status(201).json({ data: await bills.createBill(uid(req), input) });
};

export const removeBill: RequestHandler = async (req, res) => {
  const { id } = getValidated(req, "params", idParamSchema);
  await bills.deleteBill(uid(req), id);
  res.status(204).end();
};
