import { type Category, createCategorySchema, type Direction, DIRECTIONS } from "@template/shared";
import { type SubmitEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { ApiError } from "@/lib/api-client";
import { formString } from "@/lib/form";

import { useCategories, useCreateCategory, useDeleteCategory } from "../api/category-queries";

const TITLE: Record<Direction, string> = { OUT: "Expenses", IN: "Income" };
const selectClass = "rounded-lg border border-line bg-surface px-3 py-2 text-sm";

function CategoryItem({
  category,
  nested,
  onDelete,
}: {
  category: Category;
  nested: boolean;
  onDelete: (id: string) => void;
}) {
  return (
    <li
      className={`flex items-center gap-3 rounded-card border border-line bg-surface px-3 py-2 ${nested ? "ml-8" : ""}`}
    >
      <span
        aria-hidden="true"
        className="flex size-8 items-center justify-center rounded-full"
        style={{ backgroundColor: `${category.color}26` }}
      >
        {category.icon}
      </span>
      <span className="flex-1 text-sm">{category.name}</span>
      <Button
        variant="danger"
        onClick={() => {
          onDelete(category.id);
        }}
      >
        Delete
      </Button>
    </li>
  );
}

/** Category tree (category -> subcategory), split into expenses and income. */
export function CategoriesView() {
  const { data, isPending, isError } = useCategories();
  const create = useCreateCategory();
  const remove = useDeleteCategory();
  const [error, setError] = useState<string | null>(null);

  if (isPending) return <Spinner />;
  if (isError) return <ErrorMessage message="Could not load categories" />;

  const topLevel = data.filter((c) => !c.parentId);

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const parsed = createCategorySchema.safeParse({
      name: formString(values, "name"),
      direction: formString(values, "direction"),
      parentId: formString(values, "parentId") || undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid category");
      return;
    }
    setError(null);
    create.mutate(parsed.data, {
      onSuccess: () => {
        form.reset();
      },
      onError: (err) => {
        setError(err instanceof ApiError ? err.message : "Could not add the category");
      },
    });
  }

  function handleDelete(id: string) {
    setError(null);
    remove.mutate(id, {
      onError: (err) => {
        setError(err instanceof ApiError ? err.message : "Could not delete the category");
      },
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {DIRECTIONS.slice()
        .reverse()
        .map((direction) => (
          <section key={direction} className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-muted">{TITLE[direction]}</h3>
            <ul className="flex flex-col gap-2">
              {topLevel
                .filter((c) => c.direction === direction)
                .flatMap((parent) => [
                  <CategoryItem
                    key={parent.id}
                    category={parent}
                    nested={false}
                    onDelete={handleDelete}
                  />,
                  ...data
                    .filter((c) => c.parentId === parent.id)
                    .map((child) => (
                      <CategoryItem
                        key={child.id}
                        category={child}
                        nested
                        onDelete={handleDelete}
                      />
                    )),
                ])}
            </ul>
          </section>
        ))}

      {error && <ErrorMessage message={error} />}

      <form
        onSubmit={handleSubmit}
        className="flex flex-wrap items-end gap-2 rounded-card border border-line bg-surface p-4"
        noValidate
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="cat-name" className="text-xs font-medium">
            New category
          </label>
          <input
            id="cat-name"
            name="name"
            maxLength={40}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="cat-direction" className="text-xs font-medium">
            Type
          </label>
          <select id="cat-direction" name="direction" className={selectClass} defaultValue="OUT">
            <option value="OUT">Expense</option>
            <option value="IN">Income</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="cat-parent" className="text-xs font-medium">
            Inside (optional)
          </label>
          <select id="cat-parent" name="parentId" className={selectClass} defaultValue="">
            <option value="">Top level</option>
            {topLevel.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" disabled={create.isPending}>
          Add
        </Button>
      </form>
    </div>
  );
}
