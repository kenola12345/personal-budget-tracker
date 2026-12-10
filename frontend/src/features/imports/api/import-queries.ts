import { useMutation } from "@tanstack/react-query";
import type { CreateCategoryRuleInput, ImportPreviewBody, ImportSaveBody } from "@template/shared";

import { createRule, previewImport, saveImport } from "./imports.api";

// Plain mutations: a preview saves nothing, and the page that composes this feature
// refreshes other features' lists after a save (features can't import each other).
export const usePreviewImport = () =>
  useMutation({ mutationFn: (body: ImportPreviewBody) => previewImport(body) });

export const useSaveImport = () =>
  useMutation({ mutationFn: (body: ImportSaveBody) => saveImport(body) });

export const useCreateRule = () =>
  useMutation({ mutationFn: (input: CreateCategoryRuleInput) => createRule(input) });
