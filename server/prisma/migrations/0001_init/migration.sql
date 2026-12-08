-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "AdjustmentKind" AS ENUM ('REGION', 'ZONE', 'PURPOSE', 'REPAYMENT', 'PROMO');

-- CreateEnum
CREATE TYPE "BlocklistStatus" AS ENUM ('CLEAR', 'REVIEW', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "RateCard" (
    "id" SERIAL NOT NULL,
    "version" INTEGER NOT NULL,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RateCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuoteAdjustment" (
    "id" SERIAL NOT NULL,
    "kind" "AdjustmentKind" NOT NULL,
    "key" TEXT NOT NULL,
    "rateDeltaBps" INTEGER NOT NULL,
    "multiplierDelta" DOUBLE PRECISION,
    "label" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "QuoteAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BlocklistEntry" (
    "id" SERIAL NOT NULL,
    "hash" CHAR(64) NOT NULL,
    "prefix" CHAR(3) NOT NULL,

    CONSTRAINT "BlocklistEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TraditionalApplication" (
    "id" SERIAL NOT NULL,
    "publicId" TEXT NOT NULL,
    "rawProfile" JSONB NOT NULL,
    "result" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TraditionalApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DsApplication" (
    "id" SERIAL NOT NULL,
    "publicId" TEXT NOT NULL,
    "idempotencyKey" TEXT,
    "mode" TEXT NOT NULL,
    "ageBand" TEXT NOT NULL,
    "incomeBand" TEXT NOT NULL,
    "emiRatioBand" TEXT NOT NULL,
    "regionCode" TEXT,
    "employmentType" TEXT NOT NULL,
    "loanAmountBand" TEXT NOT NULL,
    "tenureMonths" INTEGER NOT NULL,
    "purpose" TEXT NOT NULL,
    "coverOptIn" BOOLEAN NOT NULL,
    "riskTier" INTEGER,
    "repaymentFlag" TEXT NOT NULL,
    "panToken" TEXT NOT NULL,
    "blocklistStatus" "BlocklistStatus" NOT NULL DEFAULT 'UNKNOWN',
    "notesRedacted" TEXT,
    "offerSummary" JSONB NOT NULL,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "lenderNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DsApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Receipt" (
    "id" SERIAL NOT NULL,
    "applicationPublicId" TEXT,
    "endpoint" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "accepted" BOOLEAN NOT NULL,
    "bytes" INTEGER NOT NULL,
    "payload" JSONB,
    "findings" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Receipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InsightSignal" (
    "id" SERIAL NOT NULL,
    "smokerBit" BOOLEAN,
    "existingLoansBit" BOOLEAN NOT NULL,
    "day" DATE NOT NULL,

    CONSTRAINT "InsightSignal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LenderUser" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "LenderUser_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RateCard_version_key" ON "RateCard"("version");

-- CreateIndex
CREATE UNIQUE INDEX "QuoteAdjustment_kind_key_key" ON "QuoteAdjustment"("kind", "key");

-- CreateIndex
CREATE UNIQUE INDEX "BlocklistEntry_hash_key" ON "BlocklistEntry"("hash");

-- CreateIndex
CREATE INDEX "BlocklistEntry_prefix_idx" ON "BlocklistEntry"("prefix");

-- CreateIndex
CREATE UNIQUE INDEX "TraditionalApplication_publicId_key" ON "TraditionalApplication"("publicId");

-- CreateIndex
CREATE UNIQUE INDEX "DsApplication_publicId_key" ON "DsApplication"("publicId");

-- CreateIndex
CREATE UNIQUE INDEX "DsApplication_idempotencyKey_key" ON "DsApplication"("idempotencyKey");

-- CreateIndex
CREATE INDEX "DsApplication_status_createdAt_idx" ON "DsApplication"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Receipt_createdAt_idx" ON "Receipt"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "LenderUser_email_key" ON "LenderUser"("email");

