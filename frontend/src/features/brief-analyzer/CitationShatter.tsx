import { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "motion/react";
import { gsap } from "gsap";
import type { VerificationDecision } from "../../shared/contracts";

interface CitationShatterProps {
  decision?: VerificationDecision;
  children: React.ReactNode;
}

const shardMotion = [
  { x: -9, y: -12, rotation: -4 },
  { x: 10, y: -10, rotation: 4 },
  { x: -12, y: 7, rotation: -5 },
  { x: 11, y: 11, rotation: 5 },
];

export function CitationShatter({
  decision,
  children,
}: CitationShatterProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion() ?? false;

  useEffect(() => {
    if (reducedMotion || decision !== "rejected" || !cardRef.current) return;
    const context = gsap.context(() => {
      gsap.fromTo(
        cardRef.current,
        { x: -2 },
        { x: 0, duration: 0.32, ease: "power2.out" },
      );
      gsap.to(cardRef.current, {
        boxShadow: "0 0 0 1px rgba(248, 113, 113, 0.5)",
        duration: 0.35,
        yoyo: true,
        repeat: 1,
        ease: "power1.inOut",
      });
      cardRef.current
        ?.querySelectorAll<HTMLElement>(".citation-shatter__shard")
        .forEach((shard, index) => {
          gsap.to(shard, {
            ...shardMotion[index % shardMotion.length],
            opacity: 0,
            duration: 0.65,
            delay: index * 0.035,
            ease: "power2.out",
          });
        });
    }, cardRef);
    return () => context.revert();
  }, [decision, reducedMotion]);

  return (
    <motion.div
      ref={cardRef}
      className={`citation-shatter citation-shatter--${decision ?? "pending"}`}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.2, ease: "easeOut" }}
    >
      {decision === "rejected" && (
        <div className="citation-shatter__surface" aria-hidden="true">
          <svg
            className="citation-shatter__fractures"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <path d="M47 0 40 22 51 35 33 49 45 63 36 100" />
            <path d="M41 22 20 17 0 26M51 35 75 29 100 38M33 49 10 57 0 70" />
            <path d="M45 63 66 70 82 100M75 29 70 10 77 0M66 70 100 63" />
          </svg>
          {shardMotion.map((_, index) => (
            <span
              className="citation-shatter__shard"
              key={index}
              style={{ clipPath: `polygon(${index * 20}% 0, 100% 0, 100% 100%)` }}
            />
          ))}
        </div>
      )}
      {children}
    </motion.div>
  );
}
