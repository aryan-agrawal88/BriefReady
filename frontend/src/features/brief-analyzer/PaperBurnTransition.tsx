import { useEffect, useMemo, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { useReducedMotion } from "motion/react";
import { gsap } from "gsap";
import type { ShaderMaterial } from "three";

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = `
  uniform float uProgress;
  uniform float uTime;
  varying vec2 vUv;

  float random(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(random(i), random(i + vec2(1.0, 0.0)), f.x),
      mix(random(i + vec2(0.0, 1.0)), random(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    float grain = noise(vUv * 13.0 + uTime * 0.08);
    float edge = vUv.x + (grain - 0.5) * 0.16 + sin(vUv.y * 19.0) * 0.018;
    float burnFront = uProgress * 1.22 - 0.11;
    float distanceToEdge = edge - burnFront;
    if (distanceToEdge < 0.0) discard;

    float glow = 1.0 - smoothstep(0.0, 0.055, distanceToEdge);
    float ember = step(0.985, noise(vUv * 95.0 + uTime * 0.7)) * glow;
    vec3 paper = vec3(0.067, 0.075, 0.094);
    vec3 fire = mix(vec3(0.98, 0.28, 0.08), vec3(1.0, 0.78, 0.25), glow);
    vec3 color = mix(paper, fire, clamp(glow * 0.9 + ember, 0.0, 1.0));
    gl_FragColor = vec4(color, 0.97);
  }
`;

interface BurnPlaneProps {
  complete: boolean;
  onComplete: () => void;
  reducedMotion: boolean;
}

function BurnPlane({ complete, onComplete, reducedMotion }: BurnPlaneProps) {
  const material = useRef<ShaderMaterial>(null);
  const { invalidate, viewport } = useThree();
  const uniforms = useMemo(
    () => ({
      uProgress: { value: 0 },
      uTime: { value: 0 },
    }),
    [],
  );

  useEffect(() => {
    if (!material.current) return;
    if (!complete) return;
    if (reducedMotion) {
      uniforms.uProgress.value = 1;
      invalidate();
      onComplete();
      return;
    }

    const timeline = gsap.timeline({
      onUpdate: invalidate,
      onComplete,
    });
    timeline
      .to(uniforms.uProgress, {
        value: 1,
        duration: 1.35,
        ease: "power2.inOut",
      })
      .to(
        uniforms.uTime,
        {
          value: 1.35,
          duration: 1.35,
          ease: "none",
        },
        0,
      )
      .to(
        ".paper-burn__copy",
        { opacity: 0, y: -8, duration: 0.85, ease: "power1.in" },
        0.15,
      );
    invalidate();
    return () => {
      timeline.kill();
    };
  }, [complete, invalidate, onComplete, reducedMotion, uniforms]);

  return (
    <mesh scale={[viewport.width, viewport.height, 1]}>
      <planeGeometry args={[1, 1]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}

interface PaperBurnTransitionProps {
  active: boolean;
  complete: boolean;
  sourceText: string;
  onComplete: () => void;
}

export function PaperBurnTransition({
  active,
  complete,
  sourceText,
  onComplete,
}: PaperBurnTransitionProps) {
  const reducedMotion = useReducedMotion() ?? false;

  if (!active) return null;

  return (
    <div className="paper-burn" aria-hidden="true">
      <Canvas
        className="paper-burn__canvas"
        dpr={[1, 1.5]}
        fallback={<div className="paper-burn__fallback" />}
        gl={{ alpha: true, antialias: false }}
        frameloop="demand"
        orthographic
        camera={{ position: [0, 0, 2], zoom: 1 }}
      >
        <BurnPlane
          complete={complete}
          onComplete={onComplete}
          reducedMotion={reducedMotion}
        />
      </Canvas>
      <p className="paper-burn__copy">
        {sourceText.trim().slice(0, 180)}
        {sourceText.length > 180 ? "..." : ""}
      </p>
    </div>
  );
}
