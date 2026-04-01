-- AlterTable
ALTER TABLE "user" ADD COLUMN     "billingCycleEndsAt" TIMESTAMP(3),
ADD COLUMN     "razorpayCustomerId" TEXT,
ADD COLUMN     "razorpaySubscriptionId" TEXT,
ADD COLUMN     "scheduledPlan" TEXT,
ADD COLUMN     "scheduledPlanEffectiveAt" TIMESTAMP(3);
