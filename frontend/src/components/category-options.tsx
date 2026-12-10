import type { Category, Direction } from "@template/shared";

/** <option>s for one direction: top-level categories, each followed by its subcategories. */
export function CategoryOptions({
  categories,
  direction,
}: {
  categories: Category[];
  direction: Direction;
}) {
  const ofDirection = categories.filter((c) => c.direction === direction);
  return (
    <>
      {ofDirection
        .filter((c) => !c.parentId)
        .flatMap((parent) => [
          <option key={parent.id} value={parent.id}>
            {parent.name}
          </option>,
          ...ofDirection
            .filter((c) => c.parentId === parent.id)
            .map((child) => (
              <option key={child.id} value={child.id}>
                {parent.name} › {child.name}
              </option>
            )),
        ])}
    </>
  );
}
