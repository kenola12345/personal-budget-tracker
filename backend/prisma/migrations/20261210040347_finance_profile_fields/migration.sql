/*
  Warnings:

  - You are about to drop the `todos` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "todos" DROP CONSTRAINT "todos_userId_fkey";

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "language" TEXT NOT NULL DEFAULT 'ja',
ADD COLUMN     "mainCurrency" TEXT NOT NULL DEFAULT 'JPY',
ADD COLUMN     "monthStartDay" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "theme" TEXT NOT NULL DEFAULT 'auto';

-- DropTable
DROP TABLE "todos";
