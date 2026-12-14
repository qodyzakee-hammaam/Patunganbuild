-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "BillRole" AS ENUM ('HOST', 'PESERTA');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('BELUM', 'MENUNGGU', 'LUNAS');

-- CreateTable
CREATE TABLE "profiles" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bills" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "bill_date" DATE NOT NULL,
    "tax_percent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "service_percent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "host_id" UUID NOT NULL,
    "invite_code" TEXT NOT NULL,
    "locked" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bill_members" (
    "bill_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "BillRole" NOT NULL DEFAULT 'PESERTA',
    "status" "PaymentStatus" NOT NULL DEFAULT 'BELUM',
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bill_members_pkey" PRIMARY KEY ("bill_id","user_id")
);

-- CreateTable
CREATE TABLE "items" (
    "id" UUID NOT NULL,
    "bill_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "qty" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "item_eaters" (
    "item_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,

    CONSTRAINT "item_eaters_pkey" PRIMARY KEY ("item_id","user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "profiles_email_key" ON "profiles"("email");

-- CreateIndex
CREATE UNIQUE INDEX "bills_invite_code_key" ON "bills"("invite_code");

-- CreateIndex
CREATE INDEX "bills_host_id_idx" ON "bills"("host_id");

-- CreateIndex
CREATE INDEX "bill_members_user_id_idx" ON "bill_members"("user_id");

-- CreateIndex
CREATE INDEX "items_bill_id_idx" ON "items"("bill_id");

-- CreateIndex
CREATE INDEX "item_eaters_user_id_idx" ON "item_eaters"("user_id");

-- AddForeignKey
ALTER TABLE "bills" ADD CONSTRAINT "bills_host_id_fkey" FOREIGN KEY ("host_id") REFERENCES "profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_members" ADD CONSTRAINT "bill_members_bill_id_fkey" FOREIGN KEY ("bill_id") REFERENCES "bills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bill_members" ADD CONSTRAINT "bill_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "items" ADD CONSTRAINT "items_bill_id_fkey" FOREIGN KEY ("bill_id") REFERENCES "bills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_eaters" ADD CONSTRAINT "item_eaters_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "item_eaters" ADD CONSTRAINT "item_eaters_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

