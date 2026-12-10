import { CategoriesView } from "@/features/categories/components/categories-view";

export function CategoriesPage() {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Categories</h2>
      <CategoriesView />
    </div>
  );
}
