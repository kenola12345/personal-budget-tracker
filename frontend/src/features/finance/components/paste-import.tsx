import TextField from "@mui/material/TextField";
import type { ImportResult } from "@template/shared";
import { type SubmitEvent, useState } from "react";
import { Link } from "react-router";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { ApiError } from "@/lib/api-client";
import { dayLabel } from "@/lib/dates";
import { formatYen } from "@/lib/money";

import { useImportStatement } from "../api/finance-queries";

const SOURCE = { YOKOHAMA: "Yokohama VISA", PAYPAY: "PayPay card", OTHER: "your entries" } as const;

/** Copy the list from the Yokohama or PayPay site, paste it here. Pasting the same list twice is safe. */
export function PasteImport() {
  const importer = useImportStatement();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [text, setText] = useState("");

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (text.trim() === "") {
      setError("Paste the statement first");
      return;
    }
    setError(null);
    importer.mutate(text, {
      onSuccess: (r) => {
        setResult(r);
        setText("");
      },
      onError: (err) => {
        setResult(null);
        setError(err instanceof ApiError ? err.message : "Could not read that");
      },
    });
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label="Paste a statement"
      className="flex flex-col gap-3"
    >
      <p className="text-sm text-muted">
        Copy the usage list from the Yokohama VISA or PayPay card page and paste it below. It works
        out which one it is, sorts each purchase into a category, and skips anything you already
        added.
      </p>
      <TextField
        id="statement-text"
        label="Paste here"
        multiline
        minRows={7}
        maxRows={14}
        fullWidth
        value={text}
        onChange={(e) => {
          setText(e.target.value);
        }}
        slotProps={{ htmlInput: { spellCheck: false } }}
      />
      {error && <ErrorMessage message={error} />}
      {result && (
        <div role="status" className="row p-4 text-sm">
          <p className="font-semibold text-brand-700">
            Added {result.added} from {SOURCE[result.source]} ({formatYen(result.addedAmount)})
          </p>
          {result.skipped > 0 && (
            <p className="text-muted">{result.skipped} were already in, so they were skipped.</p>
          )}
          <p className="mt-2">
            <Link
              to={`/?month=${result.firstDate.slice(0, 7)}`}
              className="font-medium text-brand-700 underline underline-offset-4"
            >
              See {dayLabel(result.firstDate)} on the calendar
            </Link>
          </p>
        </div>
      )}
      <div>
        <Button type="submit" disabled={importer.isPending}>
          Import
        </Button>
      </div>
    </form>
  );
}
