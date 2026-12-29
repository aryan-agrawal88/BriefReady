import { useEffect, useRef } from "react";
import { gsap } from "gsap";

interface InkRevealTransitionProps {
  active: boolean;
  duration?: number;
  intensity?: number;
  origin?: string;
  progress?: number;
  onComplete: () => void;
}

export function InkRevealTransition({
  active,
  duration = 0.85,
  intensity = 1,
  origin = "50% 50%",
  progress = 1,
  onComplete,
}: InkRevealTransitionProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) return;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reducedMotion || progress <= 0) {
      onComplete();
      return;
    }

    const overlay = overlayRef.current;
    if (!overlay) return;
    const droplets = overlay.querySelectorAll<HTMLElement>(".ink-reveal__drop");
    const boundedProgress = Math.min(progress, 1);
    const boundedIntensity = Math.max(0.35, Math.min(intensity, 2));
    const compactViewport = window.matchMedia("(max-width: 600px)").matches;
    const animationDuration = compactViewport
      ? Math.min(duration, 0.55)
      : Math.max(0.2, duration);

    gsap.set(overlay, { transformOrigin: origin });
    const timeline = gsap.timeline({ onComplete });
    timeline
      .fromTo(
        droplets,
        { scale: 0.03, opacity: 0.92 },
        {
          scale: boundedIntensity * 26 * boundedProgress,
          opacity: 0,
          duration: animationDuration,
          ease: "power2.out",
          stagger: animationDuration * 0.08,
        },
      )
      .to(overlay, { opacity: 0, duration: 0.12 }, "-=0.12");

    return () => {
      timeline.kill();
    };
  }, [active, duration, intensity, onComplete, origin, progress]);

  if (!active) return null;

  return (
    <div
      className="ink-reveal"
      ref={overlayRef}
      aria-hidden="true"
      role="presentation"
    >
      <span className="ink-reveal__drop ink-reveal__drop--one" />
      <span className="ink-reveal__drop ink-reveal__drop--two" />
      <span className="ink-reveal__drop ink-reveal__drop--three" />
      <span className="ink-reveal__caption">Confirmed requirements, made tangible.</span>
    </div>
  );
}
