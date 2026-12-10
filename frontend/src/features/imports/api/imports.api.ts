import type {
  CategoryRule,
  CreateCategoryRuleInput,
  ImportPreview,
  ImportPreviewBody,
  ImportResult,
  ImportSaveBody,
} from "@template/shared";

import { apiFetch, jsonBody } from "@/lib/api-client";

export const previewImport = (body: ImportPreviewBody): Promise<ImportPreview> =>
  apiFetch<ImportPreview>("/imports/preview", { method: "POST", ...jsonBody(body) });

export const saveImport = (body: ImportSaveBody): Promise<ImportResult> =>
  apiFetch<ImportResult>("/imports", { method: "POST", ...jsonBody(body) });

export const createRule = (input: CreateCategoryRuleInput): Promise<CategoryRule> =>
  apiFetch<CategoryRule>("/category-rules", { method: "POST", ...jsonBody(input) });
