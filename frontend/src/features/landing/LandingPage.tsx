import { motion, useReducedMotion } from "motion/react";
import type { ReadinessState } from "../../shared/contracts";
import { Badge, BrandMark, Button, Card, buttonClassName } from "../../shared/ui";
import { Link, useRouter } from "../auth";
import { useDiscoveryStore } from "../discovery/discoveryStore";
import { ReadinessCube } from "../readiness-cube";

const SAMPLE_PREVIEW_READINESS: ReadinessState = {
  score: 69,
  status: "needs_clarification",
  confirmedCount: 7,
  unclearCount: 2,
  missingCount: 1,
  calculatedAt: "2026-01-01T00:00:00.000Z",
  blocks: { resolved: 44, unresolved: 14, neutral: 6 },
};

const WORKFLOW_STEPS = [
  {
    index: "01",
    title: "Describe the client idea",
    description:
      "Enter a plain-language idea like \"an e-commerce store for my clothing brand\" to start a structured discovery project.",
    tag: "Start a Project",
  },
  {
    index: "02",
    title: "Generate a smart questionnaire",
    description:
      "BriefReady drafts tailored, plain-language questions with conditional follow-ups and examples you can edit before sharing.",
    tag: "Discovery",
  },
  {
    index: "03",
    title: "Collect & verify client answers",
    description:
      "Clients answer in a clean guided view. Responses feed Citation Lock and Clarification Studio to expose gaps and conflicts.",
    tag: "Citation Lock",
  },
  {
    index: "04",
    title: "Assess readiness & preview",
    description:
      "Track the 64-block Readiness Cube and generate an initial concept preview in Prototype Lab to align before development.",
    tag: "Concept Preview",
  },
];

const TRUST_PILLARS = [
  {
    title: "Zero assumptions",
    body: "Model output is untrusted until deterministic Citation Lock checks verify the exact source quote.",
  },
  {
    title: "Consent-gated processing",
    body: "External Gemini analysis and cloud project syncing each require explicit per-action user consent.",
  },
  {
    title: "Cookie + CSRF security",
    body: "HTTP-only session cookies with CSRF protection and revocable SHA-256-hashed share tokens — no tokens in localStorage.",
  },
];

export function LandingPage() {
  const reducedMotion = useReducedMotion() ?? false;
  const { navigate } = useRouter();
  const loadSampleProject = useDiscoveryStore((state) => state.loadSampleProject);

  const handleExploreSample = () => {
    loadSampleProject();
    navigate("/discovery");
  };

  return (
    <div className="br-landing">
      <div className="br-landing__grid" aria-hidden="true" />
      <div className="br-landing__glow" aria-hidden="true" />

      <main className="br-page br-landing__main">
        {/* Hero */}
        <section className="br-hero" aria-labelledby="landing-hero-title">
          <motion.div
            className="br-hero__copy"
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { duration: 0.36, ease: [0.22, 1, 0.36, 1] }
            }
          >
            <Badge tone="accent">Team Kortexa · BriefReady</Badge>
            <h1 id="landing-hero-title" className="br-hero__title">
              Turn client ideas into clear requirements
              <span>— and a concept preview you can discuss.</span>
            </h1>
            <p className="br-hero__subtitle">
              Describe an idea, generate a tailored client questionnaire, verify
              every answer against evidence, resolve gaps, and preview an
              initial website concept before writing production code.
            </p>

            <div className="br-hero__ctas">
              <Link to="/start" className={buttonClassName("primary", "lg")}>
                Start your own project →
              </Link>
              <Button
                variant="secondary"
                size="lg"
                onClick={handleExploreSample}
              >
                Explore a sample project
              </Button>
            </div>

            <div className="br-hero__proof" aria-label="Core guarantees">
              <span>✓ Deterministic Citation Lock</span>
              <span>✓ Guest mode preserved</span>
              <span>✓ Revocable share links</span>
            </div>
          </motion.div>

          <motion.div
            className="br-hero__visual"
            initial={reducedMotion ? false : { opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={
              reducedMotion
                ? { duration: 0 }
                : { duration: 0.42, ease: [0.22, 1, 0.36, 1], delay: 0.06 }
            }
          >
            <Card className="br-hero__cube-card">
              <div className="br-hero__cube-header">
                <span className="br-eyebrow">INTERACTIVE PREVIEW · SAMPLE</span>
                <Badge tone="cyan">69% ready</Badge>
              </div>
              <ReadinessCube
                readiness={SAMPLE_PREVIEW_READINESS}
                compact
                label="Sample preview of the 64-block readiness cube: 44 resolved, 14 unresolved, and 6 neutral blocks."
              />
              <p className="br-hero__cube-caption">
                Illustrative sample state. Drag to rotate or open the workspace
                to analyze your own client brief.
              </p>
            </Card>
          </motion.div>
        </section>

        {/* Workflow Pipeline */}
        <section
          id="how-it-works"
          className="br-landing-section"
          aria-labelledby="pipeline-title"
        >
          <div className="br-section-head">
            <p className="br-eyebrow">HOW IT WORKS</p>
            <h2 id="pipeline-title">From raw message to verified scope</h2>
          </div>
          <div className="br-steps-grid">
            {WORKFLOW_STEPS.map((step) => (
              <Card key={step.index} className="br-step-card">
                <div className="br-step-card__top">
                  <span className="br-step-card__index">{step.index}</span>
                  <Badge tone="neutral">{step.tag}</Badge>
                </div>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* Evidence Preview Strip */}
        <section
          id="evidence-model"
          className="br-landing-section"
          aria-labelledby="evidence-title"
        >
          <div className="br-section-head">
            <p className="br-eyebrow">EVIDENCE MODEL</p>
            <h2 id="evidence-title">Every requirement earns its status</h2>
          </div>
          <div className="br-evidence-grid">
            <Card className="br-evidence-card br-evidence-card--confirmed">
              <Badge tone="confirmed">Confirmed</Badge>
              <blockquote>“Budget is $1,200 and I need it by June 15.”</blockquote>
              <p>Verified against exact client-message UTF-16 range and numbers.</p>
            </Card>
            <Card className="br-evidence-card br-evidence-card--unclear">
              <Badge tone="unclear">Unclear</Badge>
              <blockquote>“Maybe add member booking later.”</blockquote>
              <p>Uncertainty detected — routed to Clarification Studio instead of assumed.</p>
            </Card>
            <Card className="br-evidence-card br-evidence-card--missing">
              <Badge tone="missing">Missing</Badge>
              <blockquote>No acceptance criteria specified yet.</blockquote>
              <p>Flagged transparently so scope gaps surface before development begins.</p>
            </Card>
          </div>
        </section>

        {/* Trust & Privacy */}
        <section
          id="privacy"
          className="br-landing-section"
          aria-labelledby="trust-title"
        >
          <div className="br-section-head">
            <p className="br-eyebrow">PRIVACY & ARCHITECTURE</p>
            <h2 id="trust-title">Built for client trust from day one</h2>
          </div>
          <div className="br-trust-grid">
            {TRUST_PILLARS.map((pillar) => (
              <Card key={pillar.title}>
                <h3>{pillar.title}</h3>
                <p>{pillar.body}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* Footer CTA */}
        <footer className="br-landing-footer">
          <div className="br-landing-footer__brand">
            <BrandMark />
            <p>Evidence-backed project requirements by Team Kortexa.</p>
          </div>
          <div className="br-landing-footer__links">
            <a href="#how-it-works">How it works</a>
            <a href="#evidence-model">Evidence model</a>
            <a href="#privacy">Privacy</a>
            <Link to="/workspace">Workspace</Link>
            <Link to="/readiness">Readiness Cube</Link>
            <Link to="/projects">Projects</Link>
            <Link to="/preview">Preview Lab</Link>
            <Link to="/login">Sign in</Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
