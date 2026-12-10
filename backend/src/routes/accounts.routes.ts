import {
  createAccountSchema,
  groupInputSchema,
  idParamSchema,
  recordBalanceSchema,
  reorderAccountsSchema,
  updateAccountSchema,
} from "@template/shared";
import { Router } from "express";

import * as groups from "../controllers/account-groups.controller.js";
import * as accounts from "../controllers/accounts.controller.js";
import * as balances from "../controllers/balances.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

export const accountsRouter = Router();
// Scoped to our own paths: a bare use() would turn unknown /api paths into 401 instead of 404.
accountsRouter.use(["/accounts", "/account-groups", "/balances", "/currencies"], requireAuth);

accountsRouter.get("/accounts", accounts.list);
accountsRouter.post("/accounts", validate({ body: createAccountSchema }), accounts.create);
accountsRouter.put("/accounts/order", validate({ body: reorderAccountsSchema }), accounts.reorder);
accountsRouter.patch(
  "/accounts/:id",
  validate({ params: idParamSchema, body: updateAccountSchema }),
  accounts.update,
);
accountsRouter.delete("/accounts/:id", validate({ params: idParamSchema }), accounts.remove);
accountsRouter.post(
  "/accounts/:id/balance",
  validate({ params: idParamSchema, body: recordBalanceSchema }),
  accounts.recordBalance,
);
accountsRouter.get(
  "/accounts/:id/balance-history",
  validate({ params: idParamSchema }),
  accounts.balanceHistory,
);

accountsRouter.get("/account-groups", groups.list);
accountsRouter.post("/account-groups", validate({ body: groupInputSchema }), groups.create);
accountsRouter.patch(
  "/account-groups/:id",
  validate({ params: idParamSchema, body: groupInputSchema }),
  groups.rename,
);
accountsRouter.delete("/account-groups/:id", validate({ params: idParamSchema }), groups.remove);

accountsRouter.get("/balances/summary", balances.summary);
accountsRouter.get("/currencies", balances.currencies);
