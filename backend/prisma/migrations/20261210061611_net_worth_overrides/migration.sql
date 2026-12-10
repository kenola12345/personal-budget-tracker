-- CreateTable
CREATE TABLE "net_worth_overrides" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,

    CONSTRAINT "net_worth_overrides_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "net_worth_overrides_userId_month_currency_key" ON "net_worth_overrides"("userId", "month", "currency");

-- AddForeignKey
ALTER TABLE "net_worth_overrides" ADD CONSTRAINT "net_worth_overrides_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
