import { PastStatementsView } from "@/features/statements/components/past-statements-view";

export function PastStatementsPage() {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">Past statements</h2>
      <PastStatementsView />
    </div>
  );
}
