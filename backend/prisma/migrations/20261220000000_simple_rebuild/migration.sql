-- The old model is replaced entirely: old accounts (different kinds and columns) are cleared first.
TRUNCATE TABLE "accounts" CASCADE;

-- CreateEnum
CREATE TYPE "ExpenseSource" AS ENUM ('YOKOHAMA', 'PAYPAY', 'OTHER');

-- AlterEnum
BEGIN;
CREATE TYPE "AccountKind_new" AS ENUM ('CHECKING', 'SAVINGS', 'CASH', 'OTHER');
ALTER TABLE "accounts" ALTER COLUMN "kind" TYPE "AccountKind_new" USING ("kind"::text::"AccountKind_new");
ALTER TYPE "AccountKind" RENAME TO "AccountKind_old";
ALTER TYPE "AccountKind_new" RENAME TO "AccountKind";
DROP TYPE "public"."AccountKind_old";
COMMIT;

-- DropForeignKey
ALTER TABLE "account_groups" DROP CONSTRAINT "account_groups_userId_fkey";

-- DropForeignKey
ALTER TABLE "accounts" DROP CONSTRAINT "accounts_groupId_fkey";

-- DropForeignKey
ALTER TABLE "accounts" DROP CONSTRAINT "accounts_linkedAccountId_fkey";

-- DropForeignKey
ALTER TABLE "balance_snapshots" DROP CONSTRAINT "balance_snapshots_accountId_fkey";

-- DropForeignKey
ALTER TABLE "balance_snapshots" DROP CONSTRAINT "balance_snapshots_userId_fkey";

-- DropForeignKey
ALTER TABLE "bills" DROP CONSTRAINT "bills_accountId_fkey";

-- DropForeignKey
ALTER TABLE "bills" DROP CONSTRAINT "bills_userId_fkey";

-- DropForeignKey
ALTER TABLE "budgets" DROP CONSTRAINT "budgets_categoryId_fkey";

-- DropForeignKey
ALTER TABLE "budgets" DROP CONSTRAINT "budgets_userId_fkey";

-- DropForeignKey
ALTER TABLE "categories" DROP CONSTRAINT "categories_parentId_fkey";

-- DropForeignKey
ALTER TABLE "categories" DROP CONSTRAINT "categories_userId_fkey";

-- DropForeignKey
ALTER TABLE "category_rules" DROP CONSTRAINT "category_rules_categoryId_fkey";

-- DropForeignKey
ALTER TABLE "category_rules" DROP CONSTRAINT "category_rules_userId_fkey";

-- DropForeignKey
ALTER TABLE "import_batches" DROP CONSTRAINT "import_batches_accountId_fkey";

-- DropForeignKey
ALTER TABLE "import_batches" DROP CONSTRAINT "import_batches_userId_fkey";

-- DropForeignKey
ALTER TABLE "net_worth_overrides" DROP CONSTRAINT "net_worth_overrides_userId_fkey";

-- DropForeignKey
ALTER TABLE "recurring_items" DROP CONSTRAINT "recurring_items_accountId_fkey";

-- DropForeignKey
ALTER TABLE "recurring_items" DROP CONSTRAINT "recurring_items_categoryId_fkey";

-- DropForeignKey
ALTER TABLE "recurring_items" DROP CONSTRAINT "recurring_items_userId_fkey";

-- DropForeignKey
ALTER TABLE "recurring_overrides" DROP CONSTRAINT "recurring_overrides_recurringId_fkey";

-- DropForeignKey
ALTER TABLE "subscriptions" DROP CONSTRAINT "subscriptions_userId_fkey";

-- DropForeignKey
ALTER TABLE "transaction_splits" DROP CONSTRAINT "transaction_splits_categoryId_fkey";

-- DropForeignKey
ALTER TABLE "transaction_splits" DROP CONSTRAINT "transaction_splits_transactionId_fkey";

-- DropForeignKey
ALTER TABLE "transactions" DROP CONSTRAINT "transactions_accountId_fkey";

-- DropForeignKey
ALTER TABLE "transactions" DROP CONSTRAINT "transactions_billId_fkey";

-- DropForeignKey
ALTER TABLE "transactions" DROP CONSTRAINT "transactions_categoryId_fkey";

-- DropForeignKey
ALTER TABLE "transactions" DROP CONSTRAINT "transactions_importBatchId_fkey";

-- DropForeignKey
ALTER TABLE "transactions" DROP CONSTRAINT "transactions_userId_fkey";

-- DropForeignKey
ALTER TABLE "widget_layouts" DROP CONSTRAINT "widget_layouts_categoryId_fkey";

-- DropForeignKey
ALTER TABLE "widget_layouts" DROP CONSTRAINT "widget_layouts_userId_fkey";

-- AlterTable
ALTER TABLE "accounts" DROP COLUMN "archived",
DROP COLUMN "closingDay",
DROP COLUMN "color",
DROP COLUMN "currency",
DROP COLUMN "customKindLabel",
DROP COLUMN "groupId",
DROP COLUMN "icon",
DROP COLUMN "includeInForecast",
DROP COLUMN "includeInTotal",
DROP COLUMN "institution",
DROP COLUMN "linkedAccountId",
DROP COLUMN "paymentDay",
DROP COLUMN "sortOrder",
ADD COLUMN     "balance" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL,
ALTER COLUMN "kind" SET DEFAULT 'CHECKING';

-- DropTable
DROP TABLE "account_groups";

-- DropTable
DROP TABLE "balance_snapshots";

-- DropTable
DROP TABLE "bills";

-- DropTable
DROP TABLE "budgets";

-- DropTable
DROP TABLE "categories";

-- DropTable
DROP TABLE "category_rules";

-- DropTable
DROP TABLE "import_batches";

-- DropTable
DROP TABLE "net_worth_overrides";

-- DropTable
DROP TABLE "recurring_items";

-- DropTable
DROP TABLE "recurring_overrides";

-- DropTable
DROP TABLE "subscriptions";

-- DropTable
DROP TABLE "transaction_splits";

-- DropTable
DROP TABLE "transactions";

-- DropTable
DROP TABLE "widget_layouts";

-- DropEnum
DROP TYPE "BillStatus";

-- DropEnum
DROP TYPE "Direction";

-- DropEnum
DROP TYPE "Frequency";

-- DropEnum
DROP TYPE "PaymentType";

-- DropEnum
DROP TYPE "SubStatus";

-- CreateTable
CREATE TABLE "expenses" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "merchant" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "source" "ExpenseSource" NOT NULL DEFAULT 'OTHER',
    "category" TEXT NOT NULL DEFAULT 'other',
    "note" TEXT,
    "importKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incomes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "label" TEXT NOT NULL DEFAULT 'Salary',
    "amount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "incomes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "expenses_userId_date_idx" ON "expenses"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "expenses_userId_importKey_key" ON "expenses"("userId", "importKey");

-- CreateIndex
CREATE INDEX "incomes_userId_date_idx" ON "incomes"("userId", "date");

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incomes" ADD CONSTRAINT "incomes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

