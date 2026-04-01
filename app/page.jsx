"use client";

import { Show, SignUpButton, SignInButton, useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useRef, useState } from "react";
import RazorpayCheckoutButton from "@/components/razorpay-checkout-button";
import { toast } from "sonner";

/* ─── Utility: animated counter ──────────────────────────────────────────── */
function useCounter(end, duration = 1800, trigger = false) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!trigger) return;
    let t0 = null;
    const tick = (ts) => {
      if (!t0) t0 = ts;
      const p = Math.min((ts - t0) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.floor(eased * end));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [trigger, end, duration]);
  return val;
}

/* ─── Waveform SVG (decorative) ──────────────────────────────────────────── */
const Waveform = () => (
  <svg viewBox="0 0 120 32" className="w-16 h-4" fill="none" xmlns="http://www.w3.org/2000/svg">
    {[4,8,14,6,18,10,22,8,16,6,12,8,4,10,6].map((h, i) => (
      <rect
        key={i}
        x={i * 8}
        y={(32 - h) / 2}
        width="4"
        height={h}
        rx="2"
        fill="currentColor"
        opacity={0.6 + (i % 3) * 0.15}
        style={{ animation: `bar-bounce ${0.6 + (i % 4) * 0.15}s ease-in-out ${i * 0.05}s infinite alternate` }}
      />
    ))}
  </svg>
);

/* ─── Live interview mock card ────────────────────────────────────────────── */
const InterviewCard = ({ role, company, level, score, active }) => (
  <div className={`relative rounded-2xl border p-5 transition-all duration-500 ${
    active
      ? "border-cyan-400/40 bg-cyan-400/4 shadow-[0_0_40px_rgba(34,211,238,0.08)]"
      : "border-white/6 bg-white/2"
  }`}>
    <div className="flex items-start justify-between mb-4">
      <div>
        <p className="text-[11px] text-white/30 tracking-widest uppercase mb-1">{company}</p>
        <h4 className="font-display text-base text-white/85">{role}</h4>
        <span className="inline-block mt-1.5 text-[10px] text-cyan-400/70 bg-cyan-400/10 border border-cyan-400/20 rounded-full px-2.5 py-0.5 tracking-wider">
          {level}
        </span>
      </div>
      {active && (
        <div className="flex items-center gap-1.5 bg-red-500/10 border border-red-400/30 rounded-full px-2.5 py-1">
          <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
          <span className="text-[10px] text-red-400 tracking-wider">LIVE</span>
        </div>
      )}
    </div>
    {active && (
      <div className="mb-4">
        <div className="text-cyan-400 mb-2"><Waveform /></div>
        <p className="text-xs text-white/30 italic font-sans">
          &ldquo;Walk me through how you&rsquo;d design a rate limiter at scale...&rdquo;
        </p>
      </div>
    )}
    <div className="flex items-center justify-between">
      <div className="flex gap-1 flex-wrap">
        {["DSA","System Design","Behavioural"].map((tag, i) => (
          <span key={i} className="text-[9px] text-white/25 bg-white/4 border border-white/6 rounded-full px-2 py-0.5">
            {tag}
          </span>
        ))}
      </div>
      {score && (
        <div className="text-right ml-2">
          <p className="font-display text-xl text-cyan-400">{score}</p>
          <p className="text-[9px] text-white/25 uppercase tracking-wider">Score</p>
        </div>
      )}
    </div>
  </div>
);

/* ─── Feature card ────────────────────────────────────────────────────────── */
const Feature = ({ icon, title, body }) => (
  <div className="group relative border border-white/5 rounded-2xl p-7 bg-white/1.5 hover:border-cyan-400/25 hover:bg-cyan-400/2 transition-all duration-500 cursor-default overflow-hidden">
    <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-cyan-400/3 blur-2xl translate-x-8 -translate-y-8 group-hover:bg-cyan-400/[0.07] transition-all duration-700" />
    <div className="relative">
      <div className="w-11 h-11 rounded-xl border border-white/8 bg-white/4 flex items-center justify-center mb-5 text-cyan-400 group-hover:border-cyan-400/30 group-hover:bg-cyan-400/10 transition-all duration-300 text-lg">
        {icon}
      </div>
      <h3 className="font-display text-[15px] text-white/85 mb-2.5 leading-snug">{title}</h3>
      <p className="text-sm text-white/35 leading-relaxed">{body}</p>
    </div>
  </div>
);

/* ─── Stat ────────────────────────────────────────────────────────────────── */
const Stat = ({ end, suffix, label, trigger }) => {
  const val = useCounter(end, 1800, trigger);
  return (
    <div className="text-center">
      <p className="font-display text-6xl md:text-7xl text-white/90 tabular-nums leading-none">
        {val.toLocaleString()}<span className="text-cyan-400">{suffix}</span>
      </p>
      <p className="mt-3 text-xs text-white/30 tracking-[0.25em] uppercase">{label}</p>
    </div>
  );
};

/* ─── Role pill (ticker) ─────────────────────────────────────────────────── */
const RolePill = ({ title, company }) => (
  <div className="shrink-0 flex items-center gap-3 border border-white/[0.07] rounded-full px-4 py-2 bg-white/2">
    <div className="w-5 h-5 rounded-full bg-cyan-400/20 flex items-center justify-center text-[8px] text-cyan-400 font-bold">
      {company[0]}
    </div>
    <span className="text-xs text-white/50 whitespace-nowrap">{title}</span>
    <span className="text-[10px] text-white/20">{company}</span>
  </div>
);

/* ─── Testimonial ─────────────────────────────────────────────────────────── */
const Quote = ({ text, name, role, result }) => (
  <div className="border border-white/6 rounded-2xl p-6 bg-white/1.5 flex flex-col gap-5">
    <div className="flex gap-1">
      {[...Array(5)].map((_, i) => <span key={i} className="text-cyan-400 text-xs">★</span>)}
    </div>
    <p className="font-serif text-sm text-white/60 leading-relaxed italic flex-1">&ldquo;{text}&rdquo;</p>
    <div className="pt-4 border-t border-white/5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-white/75 font-medium">{name}</p>
          <p className="text-xs text-white/30">{role}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-cyan-400 font-medium">{result}</p>
          <p className="text-[10px] text-white/20 uppercase tracking-wider">Outcome</p>
        </div>
      </div>
    </div>
  </div>
);

/* ════════════════════════════════════════════════════════════════════════════
   MAIN LANDING PAGE
════════════════════════════════════════════════════════════════════════════ */
export default function LandingPage() {
  const { isSignedIn } = useAuth();
  const statsRef = useRef(null);
  const [statsOn, setStatsOn] = useState(false);
  const [activePlan, setActivePlan] = useState(null);
  const [scheduledPlan, setScheduledPlan] = useState(null);
  const [scheduledPlanEffectiveAt, setScheduledPlanEffectiveAt] = useState(null);
  const [isSwitchingToStarter, setIsSwitchingToStarter] = useState(false);

  const normalizedActivePlan = activePlan === "standard" ? "starter" : activePlan;
  const nearestPlan =
    !isSignedIn || !normalizedActivePlan || normalizedActivePlan === "free"
      ? "starter"
      : normalizedActivePlan === "starter"
        ? "pro"
        : null;

  const refreshUserPlan = useCallback(async () => {
    if (!isSignedIn) return;

    try {
      const response = await fetch("/api/users/me", { cache: "no-store" });
      if (!response.ok) return;
      const payload = await response.json();
      setActivePlan(payload?.user?.currentPlan || "free");
      setScheduledPlan(payload?.user?.scheduledPlan || null);
      setScheduledPlanEffectiveAt(payload?.user?.scheduledPlanEffectiveAt || null);
    } catch {
      setActivePlan("free");
    }
  }, [isSignedIn]);

  useEffect(() => {
    if (!isSignedIn) {
      setActivePlan(null);
      setScheduledPlan(null);
      setScheduledPlanEffectiveAt(null);
      return;
    }

    let ignore = false;

    const load = async () => {
      if (ignore) return;
      await refreshUserPlan();
    };

    load();
    return () => {
      ignore = true;
    };
  }, [isSignedIn, refreshUserPlan]);

  useEffect(() => {
    const onPlanUpdated = () => {
      refreshUserPlan();
      const target = document.getElementById("pricing-title");
      if (!target) return;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      window.history.replaceState(null, "", "#pricing-title");
    };

    window.addEventListener("evalyze:plan-updated", onPlanUpdated);
    return () => {
      window.removeEventListener("evalyze:plan-updated", onPlanUpdated);
    };
  }, [refreshUserPlan]);

  const switchToStarter = async () => {
    if (isSwitchingToStarter) return;
    setIsSwitchingToStarter(true);

    try {
      const response = await fetch("/api/users/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: "starter", mode: "next_cycle" }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload?.error || "Could not switch to Starter plan.");
      }

      const payload = await response.json().catch(() => null);
      setScheduledPlan(payload?.scheduledPlan || "starter");
      setScheduledPlanEffectiveAt(payload?.scheduledPlanEffectiveAt || null);
      toast.success("Starter switch scheduled for next billing cycle.", {
        description: "Pro remains active until your current billing period ends.",
      });
      window.dispatchEvent(new CustomEvent("evalyze:plan-updated"));
    } catch (error) {
      console.error(error);
      toast.error(error?.message || "Could not switch to Starter. Please try again.");
      setIsSwitchingToStarter(false);
    }
  };

  useEffect(() => {
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) setStatsOn(true); },
      { threshold: 0.25 }
    );
    if (statsRef.current) obs.observe(statsRef.current);
    return () => obs.disconnect();
  }, []);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Serif+Display:ital@0;1&family=DM+Sans:wght@300;400;500&display=swap');

        :root {
          --cyan: #22d3ee;
          --cyan-dim: rgba(34,211,238,0.12);
          --cyan-glow: rgba(34,211,238,0.22);
        }

        .font-display { font-family: 'Syne', sans-serif; }
        .font-serif   { font-family: 'DM Serif Display', serif; }

        button { cursor: pointer; }
        button:disabled { cursor: not-allowed; }

        @keyframes bar-bounce {
          from { transform: scaleY(0.5); opacity: 0.4; }
          to   { transform: scaleY(1.2); opacity: 1; }
        }
        @keyframes fade-up {
          from { opacity: 0; transform: translateY(28px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes fade-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes ticker {
          0%   { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        @keyframes scan-line {
          0%   { top: -2px; opacity: 0; }
          10%  { opacity: 1; }
          90%  { opacity: 1; }
          100% { top: 100%; opacity: 0; }
        }
        @keyframes orb-drift {
          0%   { transform: translate(-50%,-50%) scale(1); }
          100% { transform: translate(-50%,-50%) scale(1.2); }
        }
        @keyframes float-a {
          0%   { transform: translateY(0px); }
          100% { transform: translateY(-12px); }
        }
        @keyframes float-b {
          0%   { transform: translateY(0px); }
          100% { transform: translateY(-8px); }
        }
        @keyframes spin-360 {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }

        .fade-up { animation: fade-up 0.9s cubic-bezier(0.16,1,0.3,1) forwards; opacity: 0; }
        .fade-in { animation: fade-in 0.8s ease forwards; opacity: 0; }
        .d1 { animation-delay: 0.08s; }
        .d2 { animation-delay: 0.18s; }
        .d3 { animation-delay: 0.28s; }
        .d4 { animation-delay: 0.38s; }
        .d5 { animation-delay: 0.50s; }
        .d6 { animation-delay: 0.65s; }

        .card-float-a { animation: float-a 4s ease-in-out infinite alternate; }
        .card-float-b { animation: float-b 5s ease-in-out 1.2s infinite alternate; }
        .spin-360 { display: inline-block; animation: spin-360 0.8s ease-in-out 1; }

        .ticker-wrap  { overflow: hidden; }
        .ticker-inner { display: flex; gap: 12px; width: max-content; animation: ticker 40s linear infinite; }
        .ticker-inner:hover { animation-play-state: paused; }

        .scan-parent { position: relative; overflow: hidden; }
        .scan-parent::after {
          content: '';
          position: absolute;
          left: 0; right: 0; height: 1px;
          background: linear-gradient(90deg, transparent, rgba(34,211,238,0.5), transparent);
          animation: scan-line 4s linear infinite;
        }

        .cyan-btn {
          background: var(--cyan);
          color: #030d10;
          font-weight: 700;
          box-shadow: 0 0 0 1px rgba(34,211,238,0.5), 0 0 28px rgba(34,211,238,0.28), 0 4px 20px rgba(0,0,0,0.5);
          transition: all 0.25s ease;
        }
        .cyan-btn:hover {
          background: #67e8f9;
          box-shadow: 0 0 0 1px rgba(34,211,238,0.7), 0 0 42px rgba(34,211,238,0.45), 0 4px 20px rgba(0,0,0,0.5);
          transform: translateY(-1px);
        }
        .ghost-btn {
          border: 1px solid rgba(255,255,255,0.08);
          background: rgba(255,255,255,0.02);
          transition: all 0.25s ease;
        }
        .ghost-btn:hover {
          border-color: rgba(34,211,238,0.3);
          background: rgba(34,211,238,0.04);
          color: rgba(255,255,255,0.75);
          transform: translateY(-1px);
        }
        .dot-grid {
          background-image: radial-gradient(circle, rgba(255,255,255,0.055) 1px, transparent 1px);
          background-size: 28px 28px;
        }
        .card-glow {
          box-shadow: 0 0 60px rgba(34,211,238,0.05), 0 1px 0 rgba(255,255,255,0.035) inset;
        }
        .pro-card {
          border-color: rgba(34,211,238,0.28);
          background: rgba(34,211,238,0.025);
          box-shadow: 0 0 60px rgba(34,211,238,0.07);
        }
        .noise-overlay {
          position: fixed; inset: 0; z-index: 999;
          pointer-events: none; opacity: 0.02;
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
          background-size: 180px;
        }
      `}</style>

      {/* Noise grain */}
      <div className="noise-overlay" />

      <div className="relative bg-[#07090d] text-white overflow-hidden" style={{ fontFamily: "'DM Sans', sans-serif" }}>

        {/* ── Background atmosphere ── */}
        <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
          <div style={{
            position: "absolute", left: "15%", top: "10%",
            width: "700px", height: "700px", borderRadius: "50%",
            background: "radial-gradient(circle, rgba(34,211,238,0.065) 0%, transparent 65%)",
            animation: "orb-drift 14s ease-in-out infinite alternate",
            transform: "translate(-50%,-50%)",
          }} />
          <div style={{
            position: "absolute", left: "85%", top: "55%",
            width: "500px", height: "500px", borderRadius: "50%",
            background: "radial-gradient(circle, rgba(34,211,238,0.04) 0%, transparent 65%)",
            animation: "orb-drift 18s ease-in-out 4s infinite alternate",
            transform: "translate(-50%,-50%)",
          }} />
          <div className="absolute inset-0 dot-grid" />
        </div>

        {/* ══════════════════════════════════════════════════
            HERO
        ══════════════════════════════════════════════════ */}
        <section className="relative z-10 flex items-start lg:items-center lg:min-h-dvh px-4 sm:px-6 pt-24 md:pt-28 pb-8 sm:pb-10 md:pb-20">
          <div className="max-w-7xl mx-auto w-full grid lg:grid-cols-[1fr_420px] gap-10 md:gap-16 items-center">

            {/* Left */}
            <div>
              <div className="fade-in d1 inline-flex items-center gap-2 border border-cyan-400/25 bg-cyan-400/5 rounded-full px-3 sm:px-4 py-1.5 mb-6 md:mb-8">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                <span className="text-[10px] sm:text-[11px] text-cyan-300/80 tracking-[0.16em] sm:tracking-[0.2em] uppercase font-display">
                  AI-Powered Interview Marketplace
                </span>
              </div>

              <h1 className="mb-6 leading-none">
                <span className="fade-up d1 block font-display text-4xl sm:text-5xl md:text-6xl xl:text-[72px] leading-[1.02] tracking-tight text-white/90" style={{ fontWeight: 800 }}>
                  Interview smarter.
                </span>
                <span className="fade-up d2 block font-serif italic text-4xl sm:text-5xl md:text-6xl xl:text-[72px] leading-[1.06]" style={{ color: "var(--cyan)" }}>
                  Hire faster.
                </span>
                <span className="fade-up d3 block font-display text-4xl sm:text-5xl md:text-6xl xl:text-[72px] leading-[1.02] tracking-tight text-white/90" style={{ fontWeight: 800 }}>
                  Scale confidently.
                </span>
              </h1>

              <p className="fade-up d4 max-w-lg text-sm sm:text-base md:text-lg text-white/40 leading-relaxed mb-8 md:mb-10" style={{ fontWeight: 300 }}>
                Evalyze connects candidates with AI interviewers and companies with pre-evaluated talent — real assessments, ranked scores, zero scheduling overhead.
              </p>

              <div className="fade-up d5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                <Show when="signed-out">
                  <SignUpButton mode="modal">
                    <button className="cyan-btn w-full sm:w-auto font-display text-sm px-6 py-3.5 rounded-xl tracking-wide">
                      Start your AI interview →
                    </button>
                  </SignUpButton>
                  <SignUpButton mode="modal">
                    <button className="ghost-btn w-full sm:w-auto font-display text-sm text-white/50 px-6 py-3.5 rounded-xl tracking-wide">
                      Hire pre-evaluated talent
                    </button>
                  </SignUpButton>
                </Show>
              </div>

              <div className="fade-in d6 mt-8 md:mt-10 grid grid-cols-3 gap-3 sm:gap-5 max-w-md sm:max-w-xl">
                {[
                  { v: "4.9/5", l: "Candidate rating" },
                  { v: "18min", l: "Avg interview" },
                  { v: "92%", l: "Hire match rate" },
                ].map(({ v, l }, i) => (
                  <div key={i} className="min-w-0 text-center">
                    <p className="font-display text-lg sm:text-xl text-white/80" style={{ fontWeight: 700 }}>
                      {v}
                    </p>
                    <p className="mt-1 text-[9px] sm:text-[10px] text-white/25 uppercase tracking-wider leading-tight">{l}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: stacked cards */}
            <div className="relative hidden lg:block">
              <div className="card-float-a relative z-20 scan-parent rounded-2xl">
                <InterviewCard role="Senior Backend Engineer" company="Stripe" level="L5 · Remote" active={true} />
              </div>
              <div className="card-float-b relative z-10 mt-4 ml-8 opacity-65">
                <InterviewCard role="Staff Product Designer" company="Linear" level="IC6 · Hybrid" score="94" active={false} />
              </div>
              <div className="absolute -bottom-12 left-1/2 -translate-x-1/2 w-3/4 h-20 blur-3xl pointer-events-none rounded-full" style={{ background: "rgba(34,211,238,0.1)" }} />
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════
            TICKER
        ══════════════════════════════════════════════════ */}
        <div className="relative z-10 border-y border-white/5 py-4 ticker-wrap">
          <div className="ticker-inner">
            {[...Array(2)].flatMap(() => [
              { title: "Senior ML Engineer", company: "Anthropic" },
              { title: "Staff SWE – Infra", company: "Vercel" },
              { title: "Principal Designer", company: "Notion" },
              { title: "Head of Growth", company: "Loom" },
              { title: "Backend Engineer L4", company: "Figma" },
              { title: "Data Scientist", company: "Supabase" },
              { title: "Platform Engineer", company: "Resend" },
              { title: "Product Manager", company: "Linear" },
              { title: "Security Engineer", company: "Clerk" },
              { title: "iOS Engineer", company: "Arc" },
            ]).map((r, i) => <RolePill key={i} {...r} />)}
          </div>
        </div>

        {/* ══════════════════════════════════════════════════
            HOW IT WORKS — dual track
        ══════════════════════════════════════════════════ */}
        <section className="relative z-10 px-4 sm:px-6 py-16 md:py-24 lg:py-28 max-w-6xl mx-auto">
          <div className="text-center mb-12 md:mb-16">
            <p className="text-[10px] tracking-[0.35em] uppercase mb-4 font-display" style={{ color: "rgba(34,211,238,0.6)" }}>Two sides of the market</p>
            <h2 className="font-display text-4xl md:text-5xl text-white/90 leading-tight" style={{ fontWeight: 700 }}>
              Built for candidates<br />and companies alike
            </h2>
          </div>
          <div className="grid md:grid-cols-2 gap-4 md:gap-5">
            {/* Candidate track */}
            <div className="rounded-2xl border border-white/6 p-6 sm:p-8 bg-white/1.5 card-glow">
              <div className="inline-flex items-center text-[10px] tracking-widest uppercase mb-6 border border-cyan-400/25 bg-cyan-400/6 rounded-full px-3 py-1" style={{ color: "var(--cyan)" }}>
                For candidates
              </div>
              <h3 className="font-display text-2xl text-white/85 mb-8 leading-snug" style={{ fontWeight: 700 }}>
                Practice. Get evaluated.<br />Get hired.
              </h3>
              <div className="space-y-6">
                {[
                  { n: "01", t: "Choose your interview", b: "Pick from DSA, system design, PM, design, or behavioural. Select difficulty and domain." },
                  { n: "02", t: "Speak with your AI interviewer", b: "A realistic, adaptive interview tailored to the role. No scheduling. No delays." },
                  { n: "03", t: "Receive your score report", b: "Detailed rubric breakdown, transcript, and improvement areas — in minutes." },
                  { n: "04", t: "Get matched to companies", b: "Your verified score is shared with hiring companies in our marketplace." },
                ].map(({ n, t, b }) => (
                  <div key={n} className="flex gap-7">
                    <span className="font-display text-3xl text-white/10 leading-none w-10 shrink-0 pt-0.5" style={{ fontWeight: 800 }}>{n}</span>
                    <div>
                      <p className="font-display text-sm text-white/70 mb-1" style={{ fontWeight: 600 }}>{t}</p>
                      <p className="text-xs text-white/30 leading-relaxed">{b}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-8">
                <Show when="signed-out">
                  <SignUpButton mode="modal">
                    <button className="cyan-btn font-display text-sm px-5 py-3 rounded-xl">Book an AI interview →</button>
                  </SignUpButton>
                </Show>
              </div>
            </div>

            {/* Company track */}
            <div className="rounded-2xl border border-white/6 p-6 sm:p-8 bg-white/1.5 card-glow">
              <div className="inline-flex items-center text-[10px] tracking-widest uppercase mb-6 border border-white/10 bg-white/4 rounded-full px-3 py-1 text-white/40">
                For companies
              </div>
              <h3 className="font-display text-2xl text-white/85 mb-8 leading-snug" style={{ fontWeight: 700 }}>
                Post. Receive evaluated<br />candidates. Hire.
              </h3>
              <div className="space-y-6">
                {[
                  { n: "01", t: "Post your role", b: "Define the skills, level, and rubric. Our AI customises interviews to your exact spec." },
                  { n: "02", t: "Candidates self-select", b: "Applicants take AI interviews on their schedule. No recruiter time spent upfront." },
                  { n: "03", t: "Review ranked scorecards", b: "See ranked candidates with transcripts, scores, and confidence breakdowns." },
                  { n: "04", t: "Fast-track final rounds", b: "Skip first-round calls entirely. Move straight to offers on top performers." },
                ].map(({ n, t, b }) => (
                  <div key={n} className="flex gap-7">
                    <span className="font-display text-3xl text-white/10 leading-none w-10 shrink-0 pt-0.5" style={{ fontWeight: 800 }}>{n}</span>
                    <div>
                      <p className="font-display text-sm text-white/70 mb-1" style={{ fontWeight: 600 }}>{t}</p>
                      <p className="text-xs text-white/30 leading-relaxed">{b}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-8">
                <button className="ghost-btn font-display text-sm text-white/50 px-5 py-3 rounded-xl">Post a role</button>
              </div>
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════
            FEATURES
        ══════════════════════════════════════════════════ */}
        <section className="relative z-10 px-4 sm:px-6 py-16 md:py-20 max-w-6xl mx-auto border-t border-white/4">
          <div className="text-center mb-14">
            <p className="text-[10px] tracking-[0.35em] uppercase mb-4 font-display" style={{ color: "rgba(34,211,238,0.6)" }}>Platform</p>
            <h2 className="font-display text-4xl md:text-5xl text-white/90" style={{ fontWeight: 700 }}>Everything evaluation needs</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { icon: "⌀", title: "Adaptive questioning", body: "The AI adjusts question depth and difficulty in real time — no two interviews are the same." },
              { icon: "◈", title: "Multi-format interviews", body: "Code execution, whiteboard walkthroughs, verbal reasoning, and behavioural — all in one session." },
              { icon: "◎", title: "Objective scoring rubrics", body: "Every answer is evaluated against structured rubrics. No interviewer bias. No inconsistency." },
              { icon: "⬡", title: "Role-specific calibration", body: "Post a JD and our system calibrates interview depth to match your team's exact bar." },
              { icon: "◫", title: "Full transcript + replay", body: "Every session is recorded, transcribed, and annotated. Share with your team in one link." },
              { icon: "◧", title: "Verified score badges", body: "Candidates carry scores across applications. Companies trust verified performance over CVs." },
            ].map((f) => <Feature key={f.title} {...f} />)}
          </div>
        </section>

        {/* ══════════════════════════════════════════════════
            STATS
        ══════════════════════════════════════════════════ */}
        <section ref={statsRef} className="relative z-10 px-4 sm:px-6 py-16 md:py-24 lg:py-28 border-t border-white/4">
          <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-10 md:gap-6">
            <Stat end={14000} suffix="+" label="Interviews completed" trigger={statsOn} />
            <Stat end={92}    suffix="%" label="Hire match rate"      trigger={statsOn} />
            <Stat end={800}   suffix="+" label="Companies hiring"     trigger={statsOn} />
            <Stat end={18}    suffix="m" label="Avg session length"   trigger={statsOn} />
          </div>
        </section>

        {/* ══════════════════════════════════════════════════
            INTERVIEW TYPES
        ══════════════════════════════════════════════════ */}
        <section className="relative z-10 px-4 sm:px-6 py-16 md:py-20 border-t border-white/4 max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <p className="text-[10px] tracking-[0.35em] uppercase mb-4 font-display" style={{ color: "rgba(34,211,238,0.6)" }}>Interview types</p>
            <h2 className="font-display text-4xl text-white/90" style={{ fontWeight: 700 }}>Pick your arena</h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3 auto-rows-fr">
            {[
              { label: "Data Structures & Algorithms", icon: "⌥", sub: "LeetCode-style, timed" },
              { label: "System Design", icon: "⬡", sub: "Architecture deep-dives" },
              { label: "Behavioural", icon: "◉", sub: "STAR method, values" },
              { label: "Product Management", icon: "◈", sub: "Strategy + execution" },
              { label: "UX / Product Design", icon: "◎", sub: "Critique + portfolio" },
            ].map(({ label, icon, sub }, i) => (
              <div
                key={label}
                className={`group h-full border border-white/6 rounded-2xl p-3 sm:p-4 md:p-5 bg-white/1.5 hover:border-cyan-400/30 hover:bg-cyan-400/3 transition-all duration-300 cursor-pointer text-center flex flex-col items-center justify-center min-h-37.5 sm:min-h-41.25 ${i === 4 ? "col-span-2 md:col-span-1 justify-self-center w-[calc(50%-0.3125rem)] md:w-auto" : ""}`}
              >
                <div className="text-xl sm:text-2xl mb-2 sm:mb-3 text-cyan-400/50 group-hover:text-cyan-400 transition-colors duration-300">{icon}</div>
                <p className="font-display text-[11px] sm:text-xs text-white/65 leading-snug mb-1" style={{ fontWeight: 600 }}>{label}</p>
                <p className="text-[9px] sm:text-[10px] text-white/25">{sub}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ══════════════════════════════════════════════════
            TESTIMONIALS
        ══════════════════════════════════════════════════ */}
        <section id="pricing" className="relative z-10 scroll-mt-24 px-4 sm:px-6 py-16 md:py-24 border-t border-white/4">
          <div className="max-w-5xl mx-auto">
            <div className="text-center mb-14">
              <p className="text-[10px] tracking-[0.35em] uppercase mb-4 font-display" style={{ color: "rgba(34,211,238,0.6)" }}>Stories</p>
              <h2 className="font-display text-4xl md:text-5xl text-white/90" style={{ fontWeight: 700 }}>Real outcomes</h2>
            </div>
            <div className="grid md:grid-cols-3 gap-4">
              <Quote text="I failed three FAANG loops before Evalyze. After six AI interviews and the feedback reports, I landed an offer at Google L5 within 6 weeks." name="Arjun M." role="Backend Engineer, India" result="Google L5 offer" />
              <Quote text="We stopped doing first-round calls entirely. Candidates show up to final rounds already pre-screened. Our time-to-hire dropped from 45 days to 11." name="Priya L." role="Engineering Manager, Vercel" result="45→11 day hiring" />
              <Quote text="The system design interview was harder than my actual onsite. It felt like talking to a senior principal who genuinely pushed back on my assumptions." name="Tomás V." role="Staff SWE, Brazil" result="Stripe L6 offer" />
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════
            PRICING
        ══════════════════════════════════════════════════ */}
        <section className="relative z-10 px-4 sm:px-6 py-16 md:py-24 border-t border-white/4">
          <div className="max-w-5xl mx-auto">
            <div id="pricing-title" className="text-center mb-14 scroll-mt-24">
              <p className="text-[10px] tracking-[0.35em] uppercase mb-4 font-display" style={{ color: "rgba(34,211,238,0.6)" }}>Pricing</p>
              <h2 className="font-display text-4xl text-white/90" style={{ fontWeight: 700 }}>Transparent, fair</h2>
            </div>
            <div className="grid md:grid-cols-3 gap-4">
              <div className="rounded-2xl border border-white/6 p-7 bg-white/1.5 flex flex-col transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_0_26px_rgba(34,211,238,0.15)]">
                <p className="text-[10px] uppercase tracking-widest text-white/30 mb-4 font-display">Free</p>
                <div className="font-display text-4xl text-white/80 mb-1" style={{ fontWeight: 700 }}>$0</div>
                <p className="text-xs text-white/25 mb-7">Always free</p>
                <ul className="space-y-2.5 mb-8 flex-1">
                  {["1 mock interview session","HD video call via Stream","Persistent chat thread"].map(f => (
                    <li key={f} className="flex items-center gap-2.5 text-xs text-white/45">
                      <span className="text-cyan-400 text-xs">✦</span>{f}
                    </li>
                  ))}
                </ul>
                <Show when="signed-out">
                  <SignUpButton mode="modal">
                    <button className="w-full ghost-btn py-3 rounded-xl text-sm text-white/50 font-display">Start free</button>
                  </SignUpButton>
                </Show>
                <Show when="signed-in">
                  <button
                    type="button"
                    disabled={activePlan === "free"}
                    className={`w-full py-3 rounded-xl text-sm font-display border ${
                      activePlan === "free"
                        ? "border-cyan-400/50 bg-cyan-400/10 text-cyan-300"
                        : "ghost-btn text-white/55"
                    }`}
                  >
                    {activePlan === "free" ? "Active" : "Free plan"}
                  </button>
                </Show>
              </div>

              <div className={`rounded-2xl border p-7 flex flex-col relative overflow-hidden transition-all duration-300 ${
                nearestPlan === "starter"
                  ? "border-amber-300/55 bg-amber-300/6 shadow-[0_0_32px_rgba(245,158,11,0.22)] md:scale-[1.03] hover:md:scale-[1.05] hover:shadow-[0_0_40px_rgba(245,158,11,0.32)]"
                  : "pro-card hover:-translate-y-1 hover:shadow-[0_0_28px_rgba(34,211,238,0.2)]"
              }`}>
                <div className="absolute top-4 right-4 text-[9px] uppercase tracking-widest px-2.5 py-1 rounded-full font-display"
                  style={nearestPlan === "starter"
                    ? { background: "rgba(245,158,11,0.18)", color: "#fde68a", border: "1px solid rgba(245,158,11,0.55)" }
                    : { background: "rgba(34,211,238,0.1)", color: "var(--cyan)", border: "1px solid rgba(34,211,238,0.25)" }}>
                  {nearestPlan === "starter" ? "Popular" : "Popular"}
                </div>
                <p className="text-[10px] uppercase tracking-widest mb-4 font-display" style={{ color: nearestPlan === "starter" ? "rgba(251,191,36,0.95)" : "rgba(34,211,238,0.5)" }}>Starter</p>
                <div className="font-display text-4xl text-white/80 mb-1" style={{ fontWeight: 700 }}>
                  ₹199<span className="text-lg text-white/30" style={{ fontWeight: 400 }}>/mo</span>
                </div>
                <p className="text-xs text-white/25 mb-7">Only billed monthly</p>
                <ul className="space-y-2.5 mb-8 flex-1">
                  {["5 mock interview sessions","AI feedback report","HD video call via Stream","Persistent chat thread","Credits roll over monthly"].map(f => (
                    <li key={f} className="flex items-center gap-2.5 text-xs text-white/55">
                      <span className={`${nearestPlan === "starter" ? "text-amber-300" : "text-cyan-400"} text-xs`}>✦</span>{f}
                    </li>
                  ))}
                </ul>
                <Show when="signed-in">
                  {activePlan === "starter" ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-3 rounded-xl text-sm font-display border border-cyan-400/50 bg-cyan-400/10 text-cyan-300"
                    >
                      Active
                    </button>
                  ) : activePlan === "pro" && scheduledPlan === "starter" ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-3 rounded-xl text-sm font-display border border-red-400/45 bg-red-500/10 text-red-200"
                    >
                      {scheduledPlanEffectiveAt
                        ? `Switch scheduled for ${new Date(scheduledPlanEffectiveAt).toLocaleDateString()}`
                        : "Switch scheduled for next cycle"}
                    </button>
                  ) : activePlan === "pro" ? (
                    <button
                      type="button"
                      onClick={switchToStarter}
                      disabled={isSwitchingToStarter}
                      className="w-full py-3 rounded-xl text-sm font-display bg-linear-to-r from-rose-700 via-red-600 to-rose-700 text-rose-50 border border-red-400/45 shadow-[0_0_20px_rgba(239,68,68,0.22)] font-semibold transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_28px_rgba(239,68,68,0.35)]"
                    >
                      {isSwitchingToStarter ? "Switching..." : "Switch to Starter"}
                    </button>
                  ) : (
                    <RazorpayCheckoutButton
                      className={`w-full py-3 rounded-xl text-sm font-display ${
                        activePlan === "free"
                          ? "bg-linear-to-r from-amber-500 via-yellow-300 to-amber-500 text-[#2f2100] border border-amber-300/70 shadow-[0_0_24px_rgba(245,158,11,0.35)] font-semibold cursor-pointer transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_34px_rgba(245,158,11,0.55)]"
                          : "cyan-btn"
                      }`}
                      label="Upgrade to Starter ->"
                      plan="starter"
                    />
                  )}
                </Show>
                <Show when="signed-out">
                  <SignInButton mode="modal">
                    <button className={`w-full py-3 rounded-xl text-sm font-display ${
                      nearestPlan === "starter"
                        ? "bg-linear-to-r from-amber-500 via-yellow-300 to-amber-500 text-[#2f2100] border border-amber-300/70 shadow-[0_0_24px_rgba(245,158,11,0.35)] font-semibold"
                        : "cyan-btn"
                    }`}>
                      Upgrade to Starter →
                    </button>
                  </SignInButton>
                </Show>
              </div>

              <div className={`rounded-2xl border p-7 bg-white/1.5 flex flex-col transition-all duration-300 ${
                nearestPlan === "pro"
                  ? "border-amber-300/55 bg-amber-300/6 shadow-[0_0_32px_rgba(245,158,11,0.22)] md:scale-[1.03] hover:md:scale-[1.05] hover:shadow-[0_0_40px_rgba(245,158,11,0.32)]"
                  : "border-white/6 hover:-translate-y-1 hover:shadow-[0_0_26px_rgba(34,211,238,0.15)]"
              }`}>
                {nearestPlan === "pro" && (
                  <div className="absolute top-4 right-4 text-[9px] uppercase tracking-widest px-2.5 py-1 rounded-full font-display"
                    style={{ background: "rgba(245,158,11,0.18)", color: "#fde68a", border: "1px solid rgba(245,158,11,0.55)" }}>
                    Upgrade
                  </div>
                )}
                <p className="text-[10px] uppercase tracking-widest mb-4 font-display" style={{ color: nearestPlan === "pro" ? "rgba(251,191,36,0.95)" : "rgba(255,255,255,0.3)" }}>Pro</p>
                <div className="font-display text-4xl text-white/80 mb-1" style={{ fontWeight: 700 }}>₹699</div>
                <p className="text-xs text-white/25 mb-7">Only billed monthly</p>
                <ul className="space-y-2.5 mb-8 flex-1">
                  {["15 mock interview sessions","AI feedback report","HD video call via Stream","Persistent chat thread","Credits roll over monthly","Recording & playback link"].map(f => (
                    <li key={f} className="flex items-center gap-2.5 text-xs text-white/45">
                      <span className={`${nearestPlan === "pro" ? "text-amber-300" : "text-cyan-400"} text-xs`}>✦</span>{f}
                    </li>
                  ))}
                </ul>
                <Show when="signed-in">
                  {activePlan === "pro" ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-3 rounded-xl text-sm font-display border border-cyan-400/50 bg-cyan-400/10 text-cyan-300"
                    >
                      Active
                    </button>
                  ) : (
                    <RazorpayCheckoutButton
                      className={`w-full py-3 rounded-xl text-sm font-display ${
                        activePlan === "starter" || activePlan === "standard"
                          ? "bg-linear-to-r from-amber-500 via-yellow-300 to-amber-500 text-[#2f2100] border border-amber-300/70 shadow-[0_0_24px_rgba(245,158,11,0.35)] font-semibold cursor-pointer transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_34px_rgba(245,158,11,0.55)]"
                          : "cyan-btn"
                      }`}
                      label="Upgrade to Pro ->"
                      plan="pro"
                    />
                  )}
                </Show>
                <Show when="signed-out">
                  <SignInButton mode="modal">
                    <button className={`w-full py-3 rounded-xl text-sm font-display ${
                      nearestPlan === "pro"
                        ? "bg-linear-to-r from-amber-500 via-yellow-300 to-amber-500 text-[#2f2100] border border-amber-300/70 shadow-[0_0_24px_rgba(245,158,11,0.35)] font-semibold"
                        : "cyan-btn"
                    }`}>
                      Upgrade to Pro →
                    </button>
                  </SignInButton>
                </Show>
              </div>
            </div>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════
            FINAL CTA
        ══════════════════════════════════════════════════ */}
        <section className="relative z-10 px-4 sm:px-6 py-24 md:py-36 text-center border-t border-white/4 overflow-hidden">
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-200 h-100 rounded-full blur-[120px]" style={{ background: "rgba(34,211,238,0.05)" }} />
          </div>
          <p className="relative text-[10px] tracking-[0.35em] uppercase mb-6 font-display" style={{ color: "rgba(34,211,238,0.5)" }}>Ready?</p>
          <h2 className="relative font-display text-4xl sm:text-5xl md:text-7xl text-white/90 leading-[1.03] mb-4 max-w-3xl mx-auto" style={{ fontWeight: 800 }}>
            Your next interview<br />is waiting.
          </h2>
          <p className="relative text-base text-white/30 mb-10 max-w-sm mx-auto">
            No scheduling. No waiting. Just you and the AI — whenever you&rsquo;re ready.
          </p>
          <div className="relative flex flex-col sm:flex-row gap-3 justify-center">
            <Show when="signed-out">
              <SignUpButton mode="modal">
                <button className="cyan-btn font-display text-base px-8 py-4 rounded-xl tracking-wide">
                  Start your AI interview →
                </button>
              </SignUpButton>
            </Show>
            <button className="ghost-btn font-display text-sm text-white/40 px-8 py-4 rounded-xl">
              View open roles
            </button>
          </div>
        </section>

        {/* ══════════════════════════════════════════════════
            FOOTER
        ══════════════════════════════════════════════════ */}
        <footer className="relative z-10 border-t border-white/5 px-8 md:px-14 py-10">
          <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <span className="font-display text-base text-white/60" style={{ fontWeight: 700 }}>evalyze</span>
              <span className="font-display text-base" style={{ color: "rgba(34,211,238,0.6)", fontWeight: 700 }}>.ai</span>
              <p className="text-[10px] text-white/15 mt-0.5">AI Interview Marketplace</p>
            </div>
            <div className="flex flex-wrap justify-center gap-6 text-xs text-white/20">
              {["Candidates","Companies","Pricing","Blog","Privacy","Terms","Contact"].map(l => (
                <a key={l} href="#" className="hover:text-white/45 transition-colors duration-200">{l}</a>
              ))}
            </div>
            <p className="text-[10px] text-white/15">© 2025 Evalyze Inc.</p>
          </div>
        </footer>

      </div>
    </>
  );
}
