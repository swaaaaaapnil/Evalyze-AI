import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { db } from "@/lib/prisma";
import { PLAN_CREDITS } from "@/lib/checkUser";

const ALLOWED_PLANS = new Set(["free", "starter", "pro"]);

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const plan = body?.plan;
    const mode = body?.mode;

    if (!ALLOWED_PLANS.has(plan)) {
      return NextResponse.json({ error: "Invalid plan." }, { status: 400 });
    }

    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const existingUser = await db.user.findUnique({
      where: { clerkUserId: userId },
    });

    if (!existingUser) {
      return NextResponse.json(
        { error: "User profile not found in database." },
        { status: 404 }
      );
    }

    let user;
    if (mode === "next_cycle") {
      let effectiveAt;
      if (existingUser.billingCycleEndsAt) {
        effectiveAt = new Date(existingUser.billingCycleEndsAt);
      } else if (existingUser.creditsLastAllocatedAt) {
        effectiveAt = new Date(existingUser.creditsLastAllocatedAt);
        effectiveAt.setMonth(effectiveAt.getMonth() + 1);
      } else {
        effectiveAt = new Date();
        effectiveAt.setMonth(effectiveAt.getMonth() + 1);
      }

      // Use raw SQL for scheduled fields so this works even if the running Prisma client
      // is temporarily out of date with the latest schema during dev hot-reload.
      await db.$executeRaw`
        UPDATE "user"
        SET "scheduledPlan" = ${plan},
            "scheduledPlanEffectiveAt" = ${effectiveAt}
        WHERE "clerkUserId" = ${userId}
      `;

      user = await db.user.findUnique({
        where: { clerkUserId: userId },
      });

      return NextResponse.json({
        ok: true,
        currentPlan: user?.currentPlan,
        credits: user?.credits,
        scheduledPlan: plan,
        scheduledPlanEffectiveAt: effectiveAt,
      });
    } else {
      user = await db.user.update({
        where: { clerkUserId: userId },
        data: {
          currentPlan: plan,
          credits: PLAN_CREDITS[plan] ?? PLAN_CREDITS.free,
          creditsLastAllocatedAt: new Date(),
          scheduledPlan: null,
          scheduledPlanEffectiveAt: null,
        },
      });
    }

    if (!user) {
      return NextResponse.json(
        { error: "Unable to switch plan for current user." },
        { status: 401 }
      );
    }

    return NextResponse.json({
      ok: true,
      currentPlan: user.currentPlan,
      credits: user.credits,
      scheduledPlan: user.scheduledPlan,
      scheduledPlanEffectiveAt: user.scheduledPlanEffectiveAt,
    });
  } catch (error) {
    console.error("/api/users/plan failed:", error);
    return NextResponse.json(
      { error: `Plan update failed: ${error?.message || "server error"}` },
      { status: 500 }
    );
  }
}
