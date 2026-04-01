import Razorpay from "razorpay";
import { NextResponse } from "next/server";

const PLAN_PRICING = {
  starter: 19900, // 199 INR in paise
  pro: 69900,     // 699 INR in paise
};

const PLAN_DESCRIPTIONS = {
  starter: "Candidate Starter - Monthly",
  pro: "Candidate Pro - Monthly",
};

const PLAN_SUBSCRIPTION_IDS = {
  starter: process.env.RAZORPAY_STARTER_PLAN_ID,
  pro: process.env.RAZORPAY_PRO_PLAN_ID,
};

export async function POST(request) {
  const body = await request.json();
  const plan = body.plan || "pro";
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    return NextResponse.json(
      { error: "Razorpay test keys are missing on server." },
      { status: 500 }
    );
  }

  const amount = PLAN_PRICING[plan];
  if (!amount) {
    return NextResponse.json(
      { error: "Invalid plan selected." },
      { status: 400 }
    );
  }

  try {
    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const subscriptionPlanId = PLAN_SUBSCRIPTION_IDS[plan];
    if (subscriptionPlanId) {
      const subscription = await razorpay.subscriptions.create({
        plan_id: subscriptionPlanId,
        customer_notify: 1,
        quantity: 1,
        total_count: 120,
        notes: {
          mode: "test",
          plan: `candidate_${plan}_monthly`,
        },
      });

      return NextResponse.json({
        type: "subscription",
        subscriptionId: subscription.id,
        amount,
        currency: "INR",
        keyId,
        name: "evalyze.ai",
        description: `${PLAN_DESCRIPTIONS[plan]} (Auto-pay)`,
      });
    }

    const order = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: `evalyze_test_${Date.now()}`,
      notes: {
        mode: "test",
        plan: `candidate_${plan}_monthly`,
      },
    });

    return NextResponse.json({
      type: "order",
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
      name: "evalyze.ai",
      description: PLAN_DESCRIPTIONS[plan],
    });
  } catch (error) {
    console.error("Razorpay order creation failed:", error);
    return NextResponse.json({ error: "Failed to create Razorpay order." }, { status: 500 });
  }
}
