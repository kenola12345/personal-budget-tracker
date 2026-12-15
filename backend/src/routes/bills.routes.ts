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
import { Router } from "express";

import * as controller from "../controllers/bills.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

export const billsRouter = Router();
billsRouter.use(["/bills", "/recurring", "/statements"], requireAuth);

billsRouter.get("/bills", validate({ query: listBillsQuerySchema }), controller.listBills);
billsRouter.post("/bills", validate({ body: createBillSchema }), controller.createBill);
billsRouter.delete("/bills/:id", validate({ params: idParamSchema }), controller.removeBill);
billsRouter.post(
  "/bills/:id/pay",
  validate({ params: idParamSchema, body: payBillSchema }),
  controller.payBill,
);

billsRouter.patch(
  "/bills/:id",
  validate({ params: idParamSchema, body: updateBillSchema }),
  controller.updateBill,
);
billsRouter.get(
  "/statements",
  validate({ query: statementsQuerySchema }),
  controller.listStatements,
);

billsRouter.get("/recurring", controller.listRecurring);
billsRouter.post(
  "/recurring",
  validate({ body: createRecurringSchema }),
  controller.createRecurring,
);
billsRouter.patch(
  "/recurring/:id",
  validate({ params: idParamSchema, body: updateRecurringSchema }),
  controller.updateRecurring,
);
billsRouter.post(
  "/recurring/:id/change",
  validate({ params: idParamSchema, body: changeRecurringSchema }),
  controller.changeRecurring,
);
billsRouter.put(
  "/recurring/:id/overrides/:month",
  validate({ params: recurringMonthParamsSchema, body: setOverrideSchema }),
  controller.setOverride,
);
billsRouter.delete(
  "/recurring/:id/overrides/:month",
  validate({ params: recurringMonthParamsSchema }),
  controller.clearOverride,
);
billsRouter.delete(
  "/recurring/:id",
  validate({ params: idParamSchema }),
  controller.removeRecurring,
);
