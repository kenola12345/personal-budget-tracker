import type { Category, ImportPreview, ImportResult } from "@template/shared";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { ApiError } from "@/lib/api-client";
import { formatMoney } from "@/lib/money";

import { useCreateRule, usePreviewImport, useSaveImport } from "../api/import-queries";
import { PreviewTable, type RowState } from "./preview-table";

type Account = { id: string; name: string; currency: string };

type Props = {
  accounts: Account[];
  categories: Category[];
  /** Called after a successful save so the page can refresh other features' data. */
  onImported: (result: ImportResult) => void;
};

const toTags = (text: string): string[] =>
  text
    .split(/[,\s]+/)
    .map((t) => t.replace(/^#/, ""))
    .filter(Boolean);

function initialEdits(preview: ImportPreview): Record<number, RowState> {
  return Object.fromEntries(
    preview.rows.map((r) => [
      r.index,
      {
        include: !r.isDuplicate, // duplicates are unticked by default
        merchant: r.merchant,
        categoryId: r.suggestedCategoryId ?? "",
        tags: r.suggestedTags.join(" "),
        ruleSaved: false,
      },
    ]),
  );
}

/** Paste a statement -> preview (nothing saved) -> check the total -> save. */
export function ImportView({ accounts, categories, onImported }: Props) {
  const yenAccounts = accounts.filter((a) => a.currency === "JPY");
  const [accountId, setAccountId] = useState(yenAccounts[0]?.id ?? "");
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [edits, setEdits] = useState<Record<number, RowState>>({});
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const previewMutation = usePreviewImport();
  const saveMutation = useSaveImport();
  const ruleMutation = useCreateRule();

  if (yenAccounts.length === 0) {
    return (
      <p className="rounded-card border border-dashed border-line p-6 text-center text-sm text-muted">
        Statements are in yen. Add a JPY account (for example your card) on the Balances page first.
      </p>
    );
  }

  if (result) {
    return (
      <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4">
        <p className="font-semibold text-income">
          Imported {result.created} transactions and updated the bill.
        </p>
        <div>
          <Button
            onClick={() => {
              setResult(null);
              setPreview(null);
              setText("");
            }}
          >
            Import another statement
          </Button>
        </div>
      </div>
    );
  }

  function handlePreview() {
    setError(null);
    previewMutation.mutate(
      { accountId, text },
      {
        onSuccess: (data) => {
          setPreview(data);
          setEdits(initialEdits(data));
        },
        onError: (err) => {
          setError(err instanceof ApiError ? err.message : "Could not read the statement");
        },
      },
    );
  }

  function handleSave() {
    if (!preview) return;
    setError(null);
    saveMutation.mutate(
      {
        accountId,
        text,
        rows: preview.rows.map((r) => {
          const e = edits[r.index];
          return {
            index: r.index,
            include: e?.include ?? false,
            merchant: e?.merchant.trim() || r.merchant,
            categoryId: e?.categoryId || null,
            tags: toTags(e?.tags ?? ""),
          };
        }),
      },
      {
        onSuccess: (data) => {
          setResult(data);
          onImported(data);
        },
        onError: (err) => {
          setError(err instanceof ApiError ? err.message : "Could not import the statement");
        },
      },
    );
  }

  function handleAlways(index: number) {
    const e = edits[index];
    if (!e) return;
    ruleMutation.mutate(
      { matchText: e.merchant, matchType: "contains", categoryId: e.categoryId },
      {
        onSuccess: () => {
          setEdits((prev) => ({ ...prev, [index]: { ...e, ruleSaved: true } }));
        },
        onError: () => {
          setError("Could not save the rule");
        },
      },
    );
  }

  if (!preview) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="import-account" className="text-sm font-medium">
            Account
          </label>
          <select
            id="import-account"
            value={accountId}
            onChange={(e) => {
              setAccountId(e.target.value);
            }}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm"
          >
            {yenAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="import-text" className="text-sm font-medium">
            Statement text
          </label>
          <textarea
            id="import-text"
            rows={10}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
            }}
            placeholder="Copy your card's Web statement and paste it here"
            className="rounded-lg border border-line bg-surface px-3 py-2 font-mono text-xs"
          />
          <p className="text-xs text-muted">
            Supported: 横浜バンクカード VISA (Web明細). The pasted text is not stored, only a hash
            to stop double imports.
          </p>
        </div>
        {error && <ErrorMessage message={error} />}
        <div>
          <Button
            onClick={handlePreview}
            disabled={previewMutation.isPending || text.trim() === ""}
          >
            Preview
          </Button>
        </div>
      </div>
    );
  }

  const selected = preview.rows.filter((r) => edits[r.index]?.include);
  const selectedTotal = selected.reduce((sum, r) => sum + r.amount, 0);
  const mismatch = preview.difference !== null && preview.difference !== 0;

  return (
    <div className="flex flex-col gap-4">
      <section
        aria-label="Total check"
        className={`rounded-card border p-3 text-sm ${mismatch ? "border-overdue" : "border-line"} bg-surface`}
      >
        <p>
          Payment date <strong>{preview.paymentDate}</strong>
          {preview.cardName ? ` · ${preview.cardName}` : ""}
        </p>
        <p className="tabular-nums">
          Statement total{" "}
          <strong>
            {preview.statementTotal === null ? "—" : formatMoney(preview.statementTotal, "JPY")}
          </strong>
          {" · "}Rows total <strong>{formatMoney(preview.rowsTotal, "JPY")}</strong>
        </p>
        {mismatch ? (
          <p role="alert" className="font-semibold text-overdue">
            Totals differ by {formatMoney(Math.abs(preview.difference ?? 0), "JPY")}. A row may be
            missing or mis-read.
          </p>
        ) : (
          preview.difference === 0 && <p className="font-semibold text-income">Totals match ✓</p>
        )}
        <p className="text-muted">
          {selected.length} of {preview.rows.length} rows selected (
          {formatMoney(selectedTotal, "JPY")})
        </p>
        {preview.alreadyImported && (
          <p role="alert" className="font-semibold text-owed">
            This exact statement was already imported for this account.
          </p>
        )}
      </section>

      <PreviewTable
        preview={preview}
        edits={edits}
        categories={categories}
        onChange={(index, patch) => {
          setEdits((prev) => {
            const current = prev[index];
            return current ? { ...prev, [index]: { ...current, ...patch } } : prev;
          });
        }}
        onAlwaysCategorise={handleAlways}
      />

      {error && <ErrorMessage message={error} />}
      <div className="flex gap-2">
        <Button
          onClick={handleSave}
          disabled={saveMutation.isPending || selected.length === 0 || preview.alreadyImported}
        >
          Import {selected.length} transactions
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setPreview(null);
            setError(null);
          }}
        >
          Back
        </Button>
      </div>
    </div>
  );
}
