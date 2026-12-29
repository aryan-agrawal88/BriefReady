import {
  Component,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useReducedMotion } from "motion/react";
import type { Group } from "three";
import type { ReadinessState } from "../../shared/contracts";
import { useThemeStore } from "../../shared/state/themeStore";
import {
  buildReadinessCubeBlocks,
  CUBE_AXIS_SIZE,
  TOTAL_BLOCKS,
  type BlockState,
  type CubeBlock,
} from "./blockLayout";

interface ReadinessCubeProps {
  readiness: ReadinessState | null;
  label?: string;
  compact?: boolean;
  showLegend?: boolean;
}

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

function canUseWebGL(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  // Avoid throwing noisy errors in jsdom / headless non-GL environments.
  if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl")),
    );
  } catch {
    return false;
  }
}

function paletteForTheme(isDark: boolean) {
  return {
    resolved: isDark ? "#22d3ee" : "#0891b2",
    resolvedEmissive: isDark ? "#0e7490" : "#06b6d4",
    unresolved: isDark ? "#f59e0b" : "#d97706",
    unresolvedEmissive: isDark ? "#92400e" : "#f59e0b",
    neutral: isDark ? "#262c3b" : "#cbd5e1",
    edge: isDark ? "#8b5cf6" : "#7c3aed",
  };
}

function CubeScene({
  blocks,
  isDark,
  reducedMotion,
  dragRotation,
  isDragging,
}: {
  blocks: CubeBlock[];
  isDark: boolean;
  reducedMotion: boolean;
  dragRotation: { x: number; y: number };
  isDragging: boolean;
}) {
  const groupRef = useRef<Group>(null);
  const autoYawRef = useRef(0);
  const colors = useMemo(() => paletteForTheme(isDark), [isDark]);
  const spacing = 0.62;
  const offset = ((CUBE_AXIS_SIZE - 1) * spacing) / 2;

  useFrame((_state, delta) => {
    const group = groupRef.current;
    if (!group) return;
    if (!reducedMotion && !isDragging) {
      autoYawRef.current += delta * 0.22;
    }
    const targetY = autoYawRef.current + dragRotation.y;
    group.rotation.x += (dragRotation.x - group.rotation.x) * 0.12;
    group.rotation.y += (targetY - group.rotation.y) * 0.12;
  });

  const colorOf = (state: BlockState) =>
    state === "resolved"
      ? colors.resolved
      : state === "unresolved"
        ? colors.unresolved
        : colors.neutral;

  const emissiveOf = (state: BlockState) =>
    state === "resolved"
      ? colors.resolvedEmissive
      : state === "unresolved"
        ? colors.unresolvedEmissive
        : "#000000";

  return (
    <>
      <ambientLight intensity={isDark ? 0.55 : 0.85} />
      <directionalLight position={[5, 6, 5]} intensity={isDark ? 1.15 : 1.0} />
      <directionalLight position={[-4, -3, -4]} intensity={0.4} color={colors.edge} />
      <group ref={groupRef} rotation={[0.42, 0.68, 0]}>
        {blocks.map((block) => (
          <mesh
            key={block.index}
            position={[
              block.x * spacing - offset,
              block.y * spacing - offset,
              block.z * spacing - offset,
            ]}
          >
            <boxGeometry args={[0.5, 0.5, 0.5]} />
            <meshStandardMaterial
              color={colorOf(block.state)}
              emissive={emissiveOf(block.state)}
              emissiveIntensity={block.state === "neutral" ? 0 : isDark ? 0.28 : 0.08}
              roughness={block.state === "neutral" ? 0.72 : 0.28}
              metalness={block.state === "neutral" ? 0.15 : 0.35}
              transparent={block.state === "neutral"}
              opacity={block.state === "neutral" ? (isDark ? 0.42 : 0.58) : 0.96}
            />
          </mesh>
        ))}
      </group>
    </>
  );
}

function IsometricFallback({
  blocks,
  isDark,
}: {
  blocks: CubeBlock[];
  isDark: boolean;
}) {
  const colors = paletteForTheme(isDark);
  // Render 4 stacked 4x4 layers in isometric perspective for non-WebGL browsers.
  const layers = [0, 1, 2, 3].map((y) =>
    blocks.filter((block) => block.y === y),
  );

  return (
    <div className="br-cube-fallback" aria-hidden="true">
      <div className="br-cube-fallback__stack">
        {layers.map((layerBlocks, layerIndex) => (
          <div
            key={layerIndex}
            className="br-cube-fallback__layer"
            style={{ zIndex: layerIndex + 1 }}
          >
            {layerBlocks.map((block) => (
              <span
                key={block.index}
                className={`br-cube-fallback__cell br-cube-fallback__cell--${block.state}`}
                style={{
                  backgroundColor:
                    block.state === "resolved"
                      ? colors.resolved
                      : block.state === "unresolved"
                        ? colors.unresolved
                        : colors.neutral,
                }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ReadinessCube({
  readiness,
  label,
  compact = false,
  showLegend = true,
}: ReadinessCubeProps) {
  const theme = useThemeStore((state) => state.theme);
  const reducedMotion = useReducedMotion() ?? false;
  const isDark = theme === "dark";
  const webglSupported = useMemo(() => canUseWebGL(), []);
  const { blocks, counts } = useMemo(
    () => buildReadinessCubeBlocks(readiness),
    [readiness],
  );
  const [dragRotation, setDragRotation] = useState({ x: 0.42, y: 0.68 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; rotX: number; rotY: number } | null>(
    null,
  );

  const ariaLabel =
    label ??
    `64-block readiness cube: ${counts.resolved} resolved, ${counts.unresolved} unresolved, and ${counts.neutral} neutral blocks.` +
      (readiness ? ` Overall readiness score ${readiness.score} percent.` : " No analysis data yet.");

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    setIsDragging(true);
    dragStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      rotX: dragRotation.x,
      rotY: dragRotation.y,
    };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = event.clientX - dragStartRef.current.x;
    const dy = event.clientY - dragStartRef.current.y;
    setDragRotation({
      x: Math.max(-1.1, Math.min(1.1, dragStartRef.current.rotX + dy * 0.008)),
      y: dragStartRef.current.rotY + dx * 0.008,
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = 0.18;
    switch (event.key) {
      case "ArrowLeft":
        event.preventDefault();
        setDragRotation((prev) => ({ ...prev, y: prev.y - step }));
        break;
      case "ArrowRight":
        event.preventDefault();
        setDragRotation((prev) => ({ ...prev, y: prev.y + step }));
        break;
      case "ArrowUp":
        event.preventDefault();
        setDragRotation((prev) => ({
          ...prev,
          x: Math.max(-1.1, prev.x - step),
        }));
        break;
      case "ArrowDown":
        event.preventDefault();
        setDragRotation((prev) => ({
          ...prev,
          x: Math.min(1.1, prev.x + step),
        }));
        break;
      case "r":
      case "R":
        event.preventDefault();
        setDragRotation({ x: 0.42, y: 0.68 });
        break;
      default:
        break;
    }
  };

  return (
    <div
      className={`br-cube-widget ${compact ? "br-cube-widget--compact" : ""}`.trim()}
    >
      <div
        className="br-cube-stage"
        role="img"
        aria-label={ariaLabel}
        aria-roledescription={
          webglSupported ? "interactive 3D cube; use arrow keys to rotate, R to reset" : undefined
        }
        tabIndex={webglSupported ? 0 : undefined}
        onKeyDown={webglSupported ? handleKeyDown : undefined}
        onPointerDown={webglSupported ? handlePointerDown : undefined}
        onPointerMove={webglSupported ? handlePointerMove : undefined}
        onPointerUp={webglSupported ? handlePointerUp : undefined}
        onPointerLeave={webglSupported ? handlePointerUp : undefined}
      >
        {webglSupported ? (
          <WebGLErrorBoundary
            fallback={<IsometricFallback blocks={blocks} isDark={isDark} />}
          >
            <Canvas
              camera={{ position: [0, 0.35, 5.1], fov: 38 }}
              dpr={[1, 2]}
              gl={{ antialias: true, alpha: true }}
            >
              <CubeScene
                blocks={blocks}
                isDark={isDark}
                reducedMotion={reducedMotion}
                dragRotation={dragRotation}
                isDragging={isDragging}
              />
            </Canvas>
          </WebGLErrorBoundary>
        ) : (
          <IsometricFallback blocks={blocks} isDark={isDark} />
        )}
        <span className="br-cube-stage__chip" aria-hidden="true">
          {TOTAL_BLOCKS} blocks · 4×4×4
        </span>
      </div>

      {showLegend && (
        <dl className="br-cube-legend">
          <div className="br-cube-legend__item">
            <dt>
              <span className="br-cube-dot br-cube-dot--resolved" aria-hidden="true" />
              Resolved
            </dt>
            <dd>{counts.resolved}</dd>
          </div>
          <div className="br-cube-legend__item">
            <dt>
              <span className="br-cube-dot br-cube-dot--unresolved" aria-hidden="true" />
              Unresolved
            </dt>
            <dd>{counts.unresolved}</dd>
          </div>
          <div className="br-cube-legend__item">
            <dt>
              <span className="br-cube-dot br-cube-dot--neutral" aria-hidden="true" />
              Neutral
            </dt>
            <dd>{counts.neutral}</dd>
          </div>
        </dl>
      )}
    </div>
  );
}
