"use client";

import { useEffect, useState } from "react";
import { Show, SignInButton, SignUpButton, UserButton } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import Link from "next/link";

export default function Header() {
  const pathname = usePathname();
  const [showMobilePricingCta, setShowMobilePricingCta] = useState(true);

  const goToPricing = () => {
    const target = document.getElementById("pricing-title");
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    window.history.replaceState(null, "", "#pricing-title");
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLogoClick = (e) => {
    if (pathname !== "/") return;
    e.preventDefault();
    scrollToTop();
  };

  const handlePricingClick = (e) => {
    if (pathname !== "/") return;
    e.preventDefault();
    goToPricing();
  };

  useEffect(() => {
    if (pathname !== "/") return;

    let observer;
    let retryTimer;

    const attachObserver = () => {
      const target = document.getElementById("pricing-title");
      if (!target) {
        retryTimer = window.setTimeout(attachObserver, 120);
        return;
      }

      observer = new IntersectionObserver(
        ([entry]) => {
          setShowMobilePricingCta(!entry.isIntersecting);
        },
        { threshold: 0.35 }
      );

      observer.observe(target);
    };

    attachObserver();

    return () => {
      if (retryTimer) window.clearTimeout(retryTimer);
      if (observer) observer.disconnect();
    };
  }, [pathname]);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&display=swap');

        .header-logo {
          font-family: 'Syne', sans-serif;
          font-weight: 800;
          font-size: 17px;
          letter-spacing: -0.02em;
          text-decoration: none;
          user-select: none;
        }

        .nav-signin {
          font-family: 'Syne', sans-serif;
          font-size: 13px;
          font-weight: 600;
          color: rgba(255,255,255,0.45);
          padding: 8px 18px;
          border-radius: 10px;
          border: 1px solid transparent;
          background: transparent;
          cursor: pointer;
          letter-spacing: 0.02em;
          transition: color 0.2s ease, border-color 0.2s ease, background 0.2s ease;
        }
        .nav-signin:hover {
          color: rgba(255,255,255,0.78);
          border-color: rgba(255,255,255,0.08);
          background: rgba(255,255,255,0.04);
        }

        .nav-cta {
          font-family: 'Syne', sans-serif;
          font-size: 13px;
          font-weight: 700;
          color: #030e14;
          padding: 8px 18px;
          border-radius: 10px;
          background: #22d3ee;
          border: 1px solid rgba(34,211,238,0.5);
          cursor: pointer;
          letter-spacing: 0.02em;
          box-shadow: 0 0 0 1px rgba(34,211,238,0.35), 0 0 18px rgba(34,211,238,0.2);
          transition: background 0.22s ease, box-shadow 0.22s ease, transform 0.18s ease;
        }
        .nav-cta:hover {
          background: #67e8f9;
          box-shadow: 0 0 0 1px rgba(34,211,238,0.55), 0 0 30px rgba(34,211,238,0.36);
          transform: translateY(-1px);
        }
        .nav-cta:active {
          transform: translateY(0px);
        }

        .nav-link {
          font-family: 'Syne', sans-serif;
          font-size: 12px;
          font-weight: 600;
          color: rgba(255,255,255,0.45);
          letter-spacing: 0.08em;
          text-transform: uppercase;
          text-decoration: none;
          transition: color 0.2s ease;
        }
        .nav-link:hover {
          color: rgba(34,211,238,0.85);
        }

        .nav-link-auth {
          letter-spacing: 0.04em;
          padding: 8px 10px;
          border-radius: 10px;
        }
        .nav-link-pricing {
          text-transform: none;
          letter-spacing: 0.02em;
        }
        .nav-link-auth:hover {
          background: rgba(255,255,255,0.04);
        }
        @media (max-width: 640px) {
          .header-logo {
            font-size: 15px;
          }

          .nav-link {
            font-size: 11px;
          }

          .nav-link-auth {
            padding: 7px 8px;
            letter-spacing: 0.03em;
          }

          .nav-signin,
          .nav-cta {
            font-size: 12px;
            padding: 7px 12px;
            border-radius: 9px;
          }

        }
      `}</style>

      <nav
        className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 sm:px-6 md:px-14 py-3.5 border-b border-white/5"
        style={{
          backdropFilter: "blur(20px) saturate(160%)",
          WebkitBackdropFilter: "blur(20px) saturate(160%)",
          background: "rgba(7,9,13,0.8)",
        }}
      >
        {/* Logo */}
        <Link href="/" onClick={handleLogoClick} className="header-logo">
          <span style={{ color: "rgba(255,255,255,0.82)" }}>evalyze</span>
          <span style={{ color: "#22d3ee" }}>.ai</span>
        </Link>

        {/* Auth controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Show when="signed-in">
            <UserButton
              appearance={{
                elements: {
                  avatarBox: {
                    width: "32px",
                    height: "32px",
                    borderRadius: "50%",
                    outline: "1px solid rgba(255,255,255,0.1)",
                    transition: "outline-color 0.2s ease",
                  },
                },
              }}
            />
          </Show>
          <Show when="signed-out">
            <Link href="/#pricing-title" onClick={handlePricingClick} className="nav-link nav-link-auth nav-link-pricing hidden sm:inline-flex">
              Pricing
            </Link>
            <SignInButton mode="modal">
              <button className="nav-signin">Sign In</button>
            </SignInButton>
            <SignUpButton mode="modal">
              <button className="nav-cta">Get Started →</button>
            </SignUpButton>
          </Show>
        </div>
      </nav>

      {pathname === "/" && showMobilePricingCta && (
        <button
          type="button"
          onClick={goToPricing}
          aria-label="Go to pricing"
          className="fixed right-0 top-37.5 z-40 h-12 w-12 md:h-13 md:w-13 rounded-l-xl bg-[#22d3ee] text-[#031015] font-bold text-xl flex items-center justify-center shadow-[0_0_24px_rgba(34,211,238,0.45)]"
        >
          ₹
        </button>
      )}
    </>
  );
}
