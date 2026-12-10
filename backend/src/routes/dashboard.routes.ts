import {
  clearNetWorthQuerySchema,
  forecastQuerySchema,
  historyQuerySchema,
  layoutParamsSchema,
  layoutQuerySchema,
  monthlyReportQuerySchema,
  netWorthParamsSchema,
  saveLayoutSchema,
  setNetWorthSchema,
  trendQuerySchema,
} from "@template/shared";
import { Router } from "express";

import * as controller from "../controllers/dashboard.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

export const dashboardRouter = Router();
dashboardRouter.use(["/layouts", "/reports"], requireAuth);

const layoutIn = { params: layoutParamsSchema, query: layoutQuerySchema };
dashboardRouter.get("/layouts/:page", validate(layoutIn), controller.getLayout);
dashboardRouter.put(
  "/layouts/:page",
  validate({ ...layoutIn, body: saveLayoutSchema }),
  controller.saveLayout,
);
dashboardRouter.delete("/layouts/:page", validate(layoutIn), controller.resetLayout);

dashboardRouter.get(
  "/reports/monthly",
  validate({ query: monthlyReportQuerySchema }),
  controller.monthly,
);
dashboardRouter.get(
  "/reports/history",
  validate({ query: historyQuerySchema }),
  controller.history,
);
dashboardRouter.get("/reports/trend", validate({ query: trendQuerySchema }), controller.trend);

dashboardRouter.put(
  "/reports/net-worth/:month",
  validate({ params: netWorthParamsSchema, body: setNetWorthSchema }),
  controller.setNetWorth,
);
dashboardRouter.delete(
  "/reports/net-worth/:month",
  validate({ params: netWorthParamsSchema, query: clearNetWorthQuerySchema }),
  controller.clearNetWorth,
);

dashboardRouter.get(
  "/reports/forecast",
  validate({ query: forecastQuerySchema }),
  controller.forecast,
);
