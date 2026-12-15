import { createBudgetSchema, idParamSchema, updateBudgetSchema } from "@template/shared";
import { Router } from "express";

import * as controller from "../controllers/budgets.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

export const budgetsRouter = Router();
budgetsRouter.use("/budgets", requireAuth);

budgetsRouter.get("/budgets/progress", controller.progress);
budgetsRouter.post("/budgets", validate({ body: createBudgetSchema }), controller.create);
budgetsRouter.patch(
  "/budgets/:id",
  validate({ params: idParamSchema, body: updateBudgetSchema }),
  controller.update,
);
budgetsRouter.delete("/budgets/:id", validate({ params: idParamSchema }), controller.remove);
