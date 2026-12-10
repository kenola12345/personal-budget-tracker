import {
  createRecurringSchema,
  idParamSchema,
  listBillsQuerySchema,
  payBillSchema,
  updateRecurringSchema,
} from "@template/shared";
import { Router } from "express";

import * as controller from "../controllers/bills.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

export const billsRouter = Router();
billsRouter.use(["/bills", "/recurring"], requireAuth);

billsRouter.get("/bills", validate({ query: listBillsQuerySchema }), controller.listBills);
billsRouter.post(
  "/bills/:id/pay",
  validate({ params: idParamSchema, body: payBillSchema }),
  controller.payBill,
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
billsRouter.delete(
  "/recurring/:id",
  validate({ params: idParamSchema }),
  controller.removeRecurring,
);
