/** Loading placeholder: quiet skeleton blocks. role="status" lets screen readers announce it. */
export function Spinner() {
  return (
    <div role="status" className="flex flex-col gap-3 py-2">
      <div className="skeleton h-24" />
      <div className="skeleton h-14" />
      <div className="skeleton h-14" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
