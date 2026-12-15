import { setSubscriptionStatusSchema, subscriptionKeyParamsSchema } from "@template/shared";
import { Router } from "express";

import * as controller from "../controllers/subscriptions.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

export const subscriptionsRouter = Router();
subscriptionsRouter.use("/subscriptions", requireAuth);

subscriptionsRouter.get("/subscriptions", controller.list);
subscriptionsRouter.patch(
  "/subscriptions/:key",
  validate({ params: subscriptionKeyParamsSchema, body: setSubscriptionStatusSchema }),
  controller.setStatus,
);
