-- AlterTable
ALTER TABLE "recurring_items" ADD COLUMN     "endMonth" TEXT,
ADD COLUMN     "startMonth" TEXT;

-- CreateTable
CREATE TABLE "recurring_overrides" (
    "id" TEXT NOT NULL,
    "recurringId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,

    CONSTRAINT "recurring_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "recurring_overrides_recurringId_month_key" ON "recurring_overrides"("recurringId", "month");

-- AddForeignKey
ALTER TABLE "recurring_overrides" ADD CONSTRAINT "recurring_overrides_recurringId_fkey" FOREIGN KEY ("recurringId") REFERENCES "recurring_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;
