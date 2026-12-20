import {
  createAccountSchema,
  createExpenseSchema,
  createIncomeSchema,
  idParamSchema,
  importSchema,
  monthQuerySchema,
  updateAccountSchema,
  updateExpenseSchema,
  updateIncomeSchema,
} from "@template/shared";
import { Router } from "express";

import * as c from "../controllers/finance.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

export const financeRouter = Router();
financeRouter.use(["/overview", "/accounts", "/expenses", "/incomes", "/imports"], requireAuth);

financeRouter.get("/overview", validate({ query: monthQuerySchema }), c.getOverview);

financeRouter.get("/accounts", c.listAccounts);
financeRouter.post("/accounts", validate({ body: createAccountSchema }), c.createAccount);
financeRouter.patch(
  "/accounts/:id",
  validate({ params: idParamSchema, body: updateAccountSchema }),
  c.updateAccount,
);
financeRouter.delete("/accounts/:id", validate({ params: idParamSchema }), c.deleteAccount);

financeRouter.get("/expenses", validate({ query: monthQuerySchema }), c.listExpenses);
financeRouter.post("/expenses", validate({ body: createExpenseSchema }), c.createExpense);
financeRouter.patch(
  "/expenses/:id",
  validate({ params: idParamSchema, body: updateExpenseSchema }),
  c.updateExpense,
);
financeRouter.delete("/expenses/:id", validate({ params: idParamSchema }), c.deleteExpense);
financeRouter.post("/imports", validate({ body: importSchema }), c.importStatement);

financeRouter.get("/incomes", validate({ query: monthQuerySchema }), c.listIncomes);
financeRouter.post("/incomes", validate({ body: createIncomeSchema }), c.createIncome);
financeRouter.patch(
  "/incomes/:id",
  validate({ params: idParamSchema, body: updateIncomeSchema }),
  c.updateIncome,
);
financeRouter.delete("/incomes/:id", validate({ params: idParamSchema }), c.deleteIncome);
