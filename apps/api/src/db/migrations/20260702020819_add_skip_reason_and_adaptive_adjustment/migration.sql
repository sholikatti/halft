-- CreateEnum
CREATE TYPE "SkipReason" AS ENUM ('BUSY', 'FATIGUED', 'MINOR_PAIN', 'NOT_MOTIVATED');

-- CreateEnum
CREATE TYPE "AdjustmentTriggerType" AS ENUM ('EFFORT_DIVERGENCE', 'PAIN_SIGNAL');

-- AlterTable
ALTER TABLE "Session" ADD COLUMN     "skipReason" "SkipReason";

-- CreateTable
CREATE TABLE "AdaptiveAdjustment" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "triggerType" "AdjustmentTriggerType" NOT NULL,
    "signalSummary" JSONB NOT NULL,
    "changeSummary" JSONB NOT NULL,
    "explanation" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdaptiveAdjustment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdaptiveAdjustment_planId_triggerType_createdAt_idx" ON "AdaptiveAdjustment"("planId", "triggerType", "createdAt");

-- CreateIndex
CREATE INDEX "AdaptiveAdjustment_userId_createdAt_idx" ON "AdaptiveAdjustment"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "AdaptiveAdjustment" ADD CONSTRAINT "AdaptiveAdjustment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdaptiveAdjustment" ADD CONSTRAINT "AdaptiveAdjustment_planId_fkey" FOREIGN KEY ("planId") REFERENCES "TrainingPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
