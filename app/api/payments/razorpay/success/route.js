import crypto from "crypto";
import { NextResponse } from "next/server";
import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "@/lib/prisma";
import { PLAN_CREDITS } from "@/lib/checkUser";

const ALLOWED_PLANS = new Set(["starter", "pro"]);

function isAutoSuccessMode() {
  return process.env.NEXT_PUBLIC_RAZORPAY_AUTO_SUCCESS === "true";
}

function verifySignature({ orderId, paymentId, signature }) {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    throw new Error("Razorpay key secret missing on server.");
  }

  const digest = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  return digest === signature;
}

function verifySubscriptionSignature({ subscriptionId, paymentId, signature }) {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    throw new Error("Razorpay key secret missing on server.");
  }

  const digest = crypto
    .createHmac("sha256", keySecret)
    .update(`${paymentId}|${subscriptionId}`)
    .digest("hex");

  return digest === signature;
}

export async function POST(request) {
  const body = await request.json().catch(() => null);

  const plan = body?.plan;
  const razorpayOrderId = body?.razorpayOrderId;
  const razorpaySubscriptionId = body?.razorpaySubscriptionId;
  const razorpayPaymentId = body?.razorpayPaymentId;
  const razorpaySignature = body?.razorpaySignature;

  if (!ALLOWED_PLANS.has(plan)) {
    return NextResponse.json({ error: "Invalid plan." }, { status: 400 });
  }

  if (!razorpayPaymentId || (!razorpayOrderId && !razorpaySubscriptionId)) {
    return NextResponse.json(
      { error: "Missing payment identifiers." },
      { status: 400 }
    );
  }

  if (!isAutoSuccessMode()) {
    if (!razorpaySignature) {
      return NextResponse.json(
        { error: "Missing Razorpay signature." },
        { status: 400 }
      );
    }

    const verified = razorpaySubscriptionId
      ? verifySubscriptionSignature({
          subscriptionId: razorpaySubscriptionId,
          paymentId: razorpayPaymentId,
          signature: razorpaySignature,
        })
      : verifySignature({
          orderId: razorpayOrderId,
          paymentId: razorpayPaymentId,
          signature: razorpaySignature,
        });

    if (!verified) {
      return NextResponse.json(
        { error: "Invalid Razorpay signature." },
        { status: 400 }
      );
    }
  }

  const nextCycleEnd = new Date();
  nextCycleEnd.setMonth(nextCycleEnd.getMonth() + 1);

  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json(
      { error: "Unauthorized. Please sign in and try again." },
      { status: 401 }
    );
  }

  const existingUser = await db.user.findUnique({
    where: { clerkUserId: userId },
  });

  const credits = PLAN_CREDITS[plan] ?? PLAN_CREDITS.free;
  let user;

  if (existingUser) {
    // Keep updates limited to stable fields so activation succeeds even if Prisma
    // client is stale relative to newly-added optional columns.
    user = await db.user.update({
      where: { clerkUserId: userId },
      data: {
        currentPlan: plan,
        credits,
        creditsLastAllocatedAt: new Date(),
      },
    });
  } else {
    const clerkUser = await currentUser();
    const email =
      clerkUser?.primaryEmailAddress?.emailAddress ||
      clerkUser?.emailAddresses?.[0]?.emailAddress ||
      null;

    if (!email) {
      return NextResponse.json(
        { error: "Unable to create user profile: email missing." },
        { status: 400 }
      );
    }

    const name =
      clerkUser?.fullName ||
      [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(" ") ||
      null;

    user = await db.user.create({
      data: {
        clerkUserId: userId,
        email,
        name,
        imageUrl: clerkUser?.imageUrl || null,
        currentPlan: plan,
        credits,
        creditsLastAllocatedAt: new Date(),
      },
    });
  }

  if (!user) {
    return NextResponse.json(
      { error: "Unable to update user plan. Please make sure you are signed in and try again." },
      { status: 401 }
    );
  }

  return NextResponse.json({
    ok: true,
    plan: user.currentPlan,
    credits: user.credits,
    razorpayOrderId,
    razorpaySubscriptionId,
    razorpayPaymentId,
  });
}
