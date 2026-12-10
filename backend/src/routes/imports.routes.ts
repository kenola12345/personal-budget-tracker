import {
  createCategoryRuleSchema,
  idParamSchema,
  importPreviewBodySchema,
  importSaveBodySchema,
} from "@template/shared";
import { Router } from "express";

import * as imports from "../controllers/imports.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

export const importsRouter = Router();
importsRouter.use(["/imports", "/category-rules"], requireAuth);

importsRouter.post(
  "/imports/preview",
  validate({ body: importPreviewBodySchema }),
  imports.preview,
);
importsRouter.post("/imports", validate({ body: importSaveBodySchema }), imports.save);

importsRouter.get("/category-rules", imports.listRules);
importsRouter.post(
  "/category-rules",
  validate({ body: createCategoryRuleSchema }),
  imports.createRule,
);
importsRouter.delete(
  "/category-rules/:id",
  validate({ params: idParamSchema }),
  imports.removeRule,
);
