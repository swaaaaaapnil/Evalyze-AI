"use client";

import { useState } from "react";
import Script from "next/script";
import { toast } from "sonner";

const RAZORPAY_CHECKOUT_URL = "https://checkout.razorpay.com/v1/checkout.js";
const AUTO_SUCCESS =
  process.env.NEXT_PUBLIC_RAZORPAY_AUTO_SUCCESS === "true";

export default function RazorpayCheckoutButton({ className, label = "Upgrade to Pro ->", plan = "pro", disabled = false }) {
  const [isLoading, setIsLoading] = useState(false);
  const [isSdkReady, setIsSdkReady] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const handleSuccess = async ({ orderId, subscriptionId, paymentId, signature }) => {
    try {
      const response = await fetch("/api/payments/razorpay/success", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan,
          razorpayOrderId: orderId,
          razorpaySubscriptionId: subscriptionId,
          razorpayPaymentId: paymentId,
          razorpaySignature: signature,
        }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload?.error || "Failed to activate plan after payment.");
      }
    } catch (error) {
      console.error(error);
      toast.error("Payment captured but plan activation failed.", {
        description: error?.message || "Please contact support with your payment ID.",
      });
      return;
    }

    if (typeof window === "undefined") return;
    setIsCheckoutOpen(false);
    toast.success("Payment successful", {
      description: `Payment ID: ${paymentId}`,
    });
    window.dispatchEvent(new CustomEvent("evalyze:plan-updated", { detail: { plan } }));
  };

  const handlePay = async () => {
    if (isLoading || disabled) return;
    setIsLoading(true);

    try {
      if (!window.Razorpay) {
        toast.error("Unable to load Razorpay checkout.");
        return;
      }

      const response = await fetch("/api/payments/razorpay/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });

      if (!response.ok) {
        throw new Error("Failed to create Razorpay order.");
      }

      const payload = await response.json();

      if (AUTO_SUCCESS) {
        const fakePaymentId = `pay_test_${Date.now()}`;
        await handleSuccess({
          orderId: payload.orderId,
          subscriptionId: payload.subscriptionId,
          paymentId: fakePaymentId,
          signature: "test_signature",
        });
        return;
      }

      const options = {
        key: payload.keyId,
        amount: payload.amount,
        currency: payload.currency,
        name: "evalyze.ai",
        description: payload.description,
        ...(payload.type === "subscription"
          ? { subscription_id: payload.subscriptionId }
          : { order_id: payload.orderId }),
        method: {
          upi: true,
          card: true,
          netbanking: true,
          wallet: true,
        },
        handler: (result) => {
          handleSuccess({
            orderId: result.razorpay_order_id,
            subscriptionId: result.razorpay_subscription_id,
            paymentId: result.razorpay_payment_id,
            signature: result.razorpay_signature,
          });
        },
        prefill: {
          name: "",
          email: "",
          contact: "",
        },
        theme: {
          color: "#22d3ee",
        },
        modal: {
          backdropclose: true,
          escape: true,
          ondismiss: () => setIsCheckoutOpen(false),
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (err) => {
        setIsCheckoutOpen(false);
        const message =
          err?.error?.description || "Payment failed in test mode. Please try again.";
        toast.error(message);
      });
      setIsCheckoutOpen(true);
      rzp.open();
    } catch (error) {
      setIsCheckoutOpen(false);
      console.error(error);
      toast.error("Could not start payment.", {
        description: "Check your Razorpay test keys and plan setup.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <Script src={RAZORPAY_CHECKOUT_URL} strategy="afterInteractive" onLoad={() => setIsSdkReady(true)} />
      {isCheckoutOpen && (
        <div className="fixed inset-0 z-60 pointer-events-none backdrop-blur-md bg-black/25" />
      )}
      <button type="button" onClick={handlePay} disabled={disabled || isLoading || !isSdkReady} className={className}>
        {disabled ? label : isLoading ? "Starting payment..." : !isSdkReady ? "Loading payment..." : label}
      </button>
    </>
  );
}
