import { useMe } from "@/features/auth/api/auth-queries";

/** Placeholder until the dashboard widgets (Phase 5) exist. */
export function HomePage() {
  const { user } = useMe();
  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-xl font-semibold">Welcome, {user?.name}</h2>
      <p className="text-sm text-muted">Your dashboard will appear here.</p>
    </div>
  );
}
