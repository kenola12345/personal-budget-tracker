import { Router } from "express";

import { accountsRouter } from "./accounts.routes.js";
import { authRouter } from "./auth.routes.js";
import { billsRouter } from "./bills.routes.js";
import { budgetsRouter } from "./budgets.routes.js";
import { dashboardRouter } from "./dashboard.routes.js";
import { healthRouter } from "./health.routes.js";
import { importsRouter } from "./imports.routes.js";
import { subscriptionsRouter } from "./subscriptions.routes.js";
import { transactionsRouter } from "./transactions.routes.js";

/** Mounted at /api by app.ts. Each feature router declares its own paths; register new ones here. */
export const apiRouter = Router();

apiRouter.use(healthRouter);
apiRouter.use(authRouter);
apiRouter.use(accountsRouter);
apiRouter.use(transactionsRouter);
apiRouter.use(importsRouter);
apiRouter.use(billsRouter);
apiRouter.use(dashboardRouter);
apiRouter.use(subscriptionsRouter);
apiRouter.use(budgetsRouter);
