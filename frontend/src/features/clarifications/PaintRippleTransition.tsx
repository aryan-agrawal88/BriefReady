import { AnimatePresence, motion } from "motion/react";

interface PaintRippleTransitionProps {
  active: boolean;
  tone?: "confirmed" | "neutral";
}

export function PaintRippleTransition({
  active,
  tone = "confirmed",
}: PaintRippleTransitionProps) {
  return (
    <AnimatePresence>
      {active && (
        <motion.div
          className={`paint-ripple paint-ripple--${tone}`}
          initial={{ opacity: 0.7, scale: 0.15, borderRadius: "50%" }}
          animate={{ opacity: 0, scale: 8, borderRadius: "42%" }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          aria-hidden="true"
        />
      )}
    </AnimatePresence>
  );
}
