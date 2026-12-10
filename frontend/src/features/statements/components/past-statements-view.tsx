import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import type { Statement } from "@template/shared";

import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ui/error-message";
import { Spinner } from "@/components/ui/spinner";
import { formatMoney } from "@/lib/money";

import { useStatements } from "../api/statement-queries";

const cards = (s: Statement): string => s.cards.map((c) => c.accountName).join(", ");

/** Spreadsheet-friendly copy of the list; quotes doubled so names with commas stay in one cell. */
function toCsv(rows: Statement[]): string {
  const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const head = ["Debit date", "Bank", "Cards", "Currency", "Total", "Transactions"];
  const lines = rows.map((s) =>
    [s.paymentDate, s.bankName ?? "", cards(s), s.currency, s.total, s.transactionCount]
      .map(cell)
      .join(","),
  );
  return [head.map(cell).join(","), ...lines].join("\n");
}

function download(rows: Statement[]) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "past-statements.csv";
  link.click();
  URL.revokeObjectURL(url);
}

/** Every statement that has already left the bank, as a compact table instead of floating bubbles. */
export function PastStatementsView() {
  const { data, isPending, isError } = useStatements();
  if (isPending) return <Spinner />;
  if (isError) return <ErrorMessage message="Could not load your statements" />;

  const past = data.statements.filter((s) => s.status === "PAID");
  if (past.length === 0) {
    return <p className="bubble p-6 text-center text-sm text-muted">No past statements yet.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <Button
          variant="secondary"
          onClick={() => {
            download(past);
          }}
        >
          Download CSV
        </Button>
      </div>
      <div className="bubble px-4 py-5 sm:px-6">
        <TableContainer>
          <Table size="small" aria-label="Past statements">
            <TableHead>
              <TableRow>
                <TableCell>Debit date</TableCell>
                <TableCell>Bank</TableCell>
                <TableCell>Cards</TableCell>
                <TableCell align="right">Transactions</TableCell>
                <TableCell align="right">Total</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {past.map((s) => (
                <TableRow key={s.key} hover>
                  <TableCell>{s.paymentDate}</TableCell>
                  <TableCell>{s.bankName ?? "—"}</TableCell>
                  <TableCell>{cards(s)}</TableCell>
                  <TableCell align="right">{s.transactionCount}</TableCell>
                  <TableCell align="right" className="tabular-nums">
                    {formatMoney(s.total, s.currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </div>
    </div>
  );
}
