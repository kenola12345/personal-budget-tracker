import CircularProgress from "@mui/material/CircularProgress";

/** Loading indicator. role="status" lets screen readers announce it. */
export function Spinner() {
  return (
    <div role="status" className="flex justify-center p-8">
      <CircularProgress size={28} aria-hidden="true" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
