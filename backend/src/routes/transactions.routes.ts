import {
  createCategorySchema,
  createTransactionSchema,
  idParamSchema,
  listTransactionsQuerySchema,
  updateCategorySchema,
  updateTransactionSchema,
} from "@template/shared";
import { Router } from "express";

import * as categories from "../controllers/categories.controller.js";
import * as transactions from "../controllers/transactions.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

export const transactionsRouter = Router();
// Scoped to our own paths so unknown /api paths still answer 404, not 401.
transactionsRouter.use(["/transactions", "/categories"], requireAuth);

transactionsRouter.get(
  "/transactions",
  validate({ query: listTransactionsQuerySchema }),
  transactions.list,
);
transactionsRouter.post(
  "/transactions",
  validate({ body: createTransactionSchema }),
  transactions.create,
);
transactionsRouter.patch(
  "/transactions/:id",
  validate({ params: idParamSchema, body: updateTransactionSchema }),
  transactions.update,
);
transactionsRouter.delete(
  "/transactions/:id",
  validate({ params: idParamSchema }),
  transactions.remove,
);

transactionsRouter.get("/categories", categories.list);
transactionsRouter.post("/categories", validate({ body: createCategorySchema }), categories.create);
transactionsRouter.patch(
  "/categories/:id",
  validate({ params: idParamSchema, body: updateCategorySchema }),
  categories.update,
);
transactionsRouter.delete(
  "/categories/:id",
  validate({ params: idParamSchema }),
  categories.remove,
);
