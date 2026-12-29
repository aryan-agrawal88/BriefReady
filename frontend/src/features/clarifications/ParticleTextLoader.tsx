import { useEffect, useRef } from "react";
import * as THREE from "three";

interface ParticleTextLoaderProps {
  active: boolean;
  status: string;
}

export function ParticleTextLoader({
  active,
  status,
}: ParticleTextLoaderProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active || !containerRef.current) return;
    const container = containerRef.current;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const textCanvas = document.createElement("canvas");
    textCanvas.width = 900;
    textCanvas.height = 220;
    const context = textCanvas.getContext("2d");
    if (!context) return;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.z = 30;
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    container.appendChild(renderer.domElement);

    context.fillStyle = "#ffffff";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "700 112px Space Grotesk, Arial, sans-serif";
    context.fillText("BriefReady", 450, 110);
    const pixels = context.getImageData(0, 0, 900, 220).data;
    const targets: number[] = [];
    const starts: number[] = [];
    const colors: number[] = [];
    const palette = [
      new THREE.Color("#8b5cf6"),
      new THREE.Color("#22d3ee"),
      new THREE.Color("#ffffff"),
    ];
    for (let y = 0; y < 220; y += 3) {
      for (let x = 0; x < 900; x += 3) {
        if (pixels[(y * 900 + x) * 4 + 3] < 128) continue;
        targets.push((x - 450) * 0.035, (110 - y) * 0.035, 0);
        starts.push(
          (Math.random() - 0.5) * 32,
          (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 10,
        );
        const color = palette[Math.floor(Math.random() * palette.length)];
        colors.push(color.r, color.g, color.b);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(starts, 3),
    );
    geometry.setAttribute(
      "aTarget",
      new THREE.Float32BufferAttribute(targets, 3),
    );
    geometry.setAttribute(
      "color",
      new THREE.Float32BufferAttribute(colors, 3),
    );
    const material = new THREE.ShaderMaterial({
      vertexColors: true,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uPointSize: { value: 2.2 },
      },
      vertexShader: `
        attribute vec3 aTarget;
        varying vec3 vColor;
        uniform float uTime;
        uniform float uProgress;
        uniform float uPointSize;
        void main() {
          float eased = uProgress * uProgress * (3.0 - 2.0 * uProgress);
          vec3 turbulence = vec3(
            sin(uTime + position.y * 1.7),
            cos(uTime + position.x * 1.3),
            sin(uTime * 0.7)
          ) * (1.0 - eased) * 0.7;
          vec3 transformed = mix(position + turbulence, aTarget, eased);
          vColor = color;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
          gl_PointSize = uPointSize * (1.0 + eased * 0.35);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        void main() {
          float distanceToCenter = distance(gl_PointCoord, vec2(0.5));
          float alpha = 1.0 - smoothstep(0.18, 0.5, distanceToCenter);
          gl_FragColor = vec4(vColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geometry, material);
    scene.add(points);

    const resize = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    let frame = 0;
    const startedAt = performance.now();
    const animate = (now: number) => {
      const elapsed = (now - startedAt) / 1000;
      material.uniforms.uTime.value = elapsed;
      material.uniforms.uProgress.value = reducedMotion
        ? 1
        : Math.min(1, elapsed / 1.8);
      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [active]);

  if (!active) return null;
  return (
    <div className="particle-loader" role="status" aria-live="polite">
      <div className="particle-loader__canvas" ref={containerRef} />
      <p>Clarity before creation.</p>
      <span>{status}</span>
    </div>
  );
}
