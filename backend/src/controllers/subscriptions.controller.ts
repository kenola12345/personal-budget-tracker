import { setSubscriptionStatusSchema, subscriptionKeyParamsSchema } from "@template/shared";
import type { RequestHandler } from "express";

import { getValidated } from "../middleware/validate.js";
import * as subscriptions from "../services/subscriptions.service.js";

const uid = (req: Parameters<RequestHandler>[0]): string => req.user?.id ?? "";

export const list: RequestHandler = async (req, res) => {
  res.json({ data: await subscriptions.listSubscriptions(uid(req)) });
};

export const setStatus: RequestHandler = async (req, res) => {
  const { key } = getValidated(req, "params", subscriptionKeyParamsSchema);
  const input = getValidated(req, "body", setSubscriptionStatusSchema);
  res.json({ data: await subscriptions.setSubscriptionStatus(uid(req), key, input) });
};
