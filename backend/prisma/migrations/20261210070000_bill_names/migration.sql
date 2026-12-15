-- A bill added by hand can have a label, so rent and electricity may share an account and a day.
ALTER TABLE "bills" ADD COLUMN "name" TEXT NOT NULL DEFAULT '';

-- DropIndex
DROP INDEX "bills_accountId_paymentDate_key";

-- CreateIndex
CREATE UNIQUE INDEX "bills_accountId_paymentDate_name_key" ON "bills"("accountId", "paymentDate", "name");
