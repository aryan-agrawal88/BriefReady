import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { BrandMark } from "../../../shared/ui/BrandMark";
import { ThemeToggle } from "../../../shared/ui/ThemeToggle";
import { Link } from "../router";
import { ArrowLeftIcon, CheckIcon, ShieldCheckIcon } from "./AuthIcons";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthLayout({
  title,
  subtitle,
  eyebrow = "KORTEXA / ACCESS",
  children,
  footer,
}: AuthLayoutProps) {
  const reducedMotion = useReducedMotion() ?? false;

  return (
    <div className="auth-shell">
      <div className="auth-shell__grid" aria-hidden="true" />
      <div className="auth-shell__glow" aria-hidden="true" />

      <header className="auth-topbar">
        <Link to="/" className="auth-topbar__brand" aria-label="BriefReady home">
          <BrandMark />
        </Link>
        <div className="auth-topbar__actions">
          <Link
            to="/workspace"
            className="auth-topbar__guest"
            aria-label="Back to workspace"
          >
            <ArrowLeftIcon size={14} />
            <span>Workspace</span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="auth-layout">
        <section className="auth-showcase" aria-label="About BriefReady">
          <div className="auth-showcase__content">
            <p className="auth-eyebrow">EVIDENCE-FIRST WORKSPACE</p>
            <h2 className="auth-showcase__headline">
              Nothing is confirmed without evidence.
              <span>Nothing is built on assumptions.</span>
            </h2>
            <p className="auth-showcase__copy">
              Turn client messages into traceable, citation-locked project
              requirements. Keep working in guest mode or sign in for synced
              workspaces.
            </p>

            <div className="auth-cube-scene" aria-hidden="true">
              <div className="auth-cube">
                <div className="auth-cube__face auth-cube__face--front" />
                <div className="auth-cube__face auth-cube__face--back" />
                <div className="auth-cube__face auth-cube__face--right" />
                <div className="auth-cube__face auth-cube__face--left" />
                <div className="auth-cube__face auth-cube__face--top" />
                <div className="auth-cube__face auth-cube__face--bottom" />
              </div>
              <div className="auth-cube__orbit auth-cube__orbit--one" />
              <div className="auth-cube__orbit auth-cube__orbit--two" />
            </div>

            <div className="auth-signals" aria-hidden="true">
              <div className="auth-signal auth-signal--confirmed">
                <span className="auth-signal__status">
                  <CheckIcon size={11} />
                  CONFIRMED
                </span>
                <span className="auth-signal__text">
                  “Budget is $1,200 and deadline is June 15.”
                </span>
                <span className="auth-signal__meta">offset 142–183</span>
              </div>
              <div className="auth-signal auth-signal--unclear">
                <span className="auth-signal__status">? UNCLEAR</span>
                <span className="auth-signal__text">
                  “Maybe add member booking later.”
                </span>
                <span className="auth-signal__meta">needs clarification</span>
              </div>
            </div>
          </div>

          <div className="auth-showcase__footer">
            <ShieldCheckIcon size={15} />
            <span>
              HTTP-only session cookies with CSRF protection · No tokens in
              localStorage
            </span>
          </div>
        </section>

        <motion.section
          className="auth-panel"
          initial={reducedMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { duration: 0.32, ease: [0.22, 1, 0.36, 1] }
          }
          aria-labelledby="auth-page-title"
        >
          <div className="auth-card">
            <div className="auth-card__header">
              <p className="auth-eyebrow">{eyebrow}</p>
              <h1 id="auth-page-title" className="auth-card__title">
                {title}
              </h1>
              <p className="auth-card__subtitle">{subtitle}</p>
            </div>
            <div className="auth-card__body">{children}</div>
            {footer && <div className="auth-card__footer">{footer}</div>}
          </div>
        </motion.section>
      </main>
    </div>
  );
}
