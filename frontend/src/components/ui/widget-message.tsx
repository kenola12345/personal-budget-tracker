/** One-line state text for inside a widget (loading / error / empty). */
export function WidgetMessage({
  kind,
  children,
}: {
  kind: "loading" | "error" | "empty";
  children: string;
}) {
  if (kind === "error") {
    return (
      <p role="alert" className="text-sm text-danger">
        {children}
      </p>
    );
  }
  return (
    <p role={kind === "loading" ? "status" : undefined} className="text-sm text-muted">
      {children}
    </p>
  );
}
