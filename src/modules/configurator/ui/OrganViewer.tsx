"use client";

import { Suspense, useEffect, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { Bounds, ContactShadows, Environment, Html, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";

/**
 * The 3D of a configuration: a .glb from /api/configurator/model/<id> (pipes with foot, recessed mouth and upper lip,
 * stopper; wooden pipe plate on a dark chest; mm, Y up, X from the left edge of the panel, Z from the back wall;
 * UVs = planar, 1 tile = 250 mm). Loaded client-side only (ConfiguratorApp: next/dynamic with ssr:false), same stack as
 * the core3D slice. The wood grain is drawn here on a canvas (no texture asset needed) and put on the materials named
 * "wood" (abachi) and "dark" (beech: foot blocks, stoppers). `labels` puts a small tag above a pipe top.
 */

export type ViewerLabel = { text: string; x: number; y: number; z: number; accent?: boolean };

/** Procedural wood grain: long fibres along V with slow colour drift, fine pores, a few darker streaks. */
function makeWoodTexture(size = 1024): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  // cheap deterministic noise
  const rnd = (i: number) => {
    const x = Math.sin(i * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };
  const col = new Float32Array(size); // per column (U) a base brightness: the fibre bands
  for (let u = 0; u < size; u++) {
    const t = u / size;
    col[u] =
      0.78 +
      0.08 * Math.sin(t * Math.PI * 2 * 9 + 1.3) +
      0.05 * Math.sin(t * Math.PI * 2 * 23 + 0.4) +
      0.03 * Math.sin(t * Math.PI * 2 * 61 + 2.1) +
      0.04 * (rnd(u) - 0.5);
  }
  for (let v = 0; v < size; v++) {
    const drift = 0.03 * Math.sin((v / size) * Math.PI * 2 * 1.7); // slow lengthwise variation
    for (let u = 0; u < size; u++) {
      const i = (v * size + u) * 4;
      let b = col[u] + drift + 0.035 * (rnd(u * 7 + v * 131) - 0.5); // pores
      // occasional darker fibre
      if (rnd(u * 3) > 0.985) b -= 0.07;
      b = Math.max(0.45, Math.min(1, b));
      d[i] = Math.round(255 * b);
      d[i + 1] = Math.round(255 * b * 0.86);
      d[i + 2] = Math.round(255 * b * 0.66);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function Organ({ url, wood }: { url: string; wood: THREE.CanvasTexture }) {
  const { scene } = useGLTF(url);
  useEffect(() => {
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = true;
      o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (!(m instanceof THREE.MeshStandardMaterial)) return;
        if (m.name === "wood") {
          m.map = wood;
          m.color = new THREE.Color(0.93, 0.80, 0.62); // abachi, light; multiplies the grain
          m.roughness = 0.62;
        } else if (m.name === "dark") {
          m.map = wood;
          m.color = new THREE.Color(0.52, 0.36, 0.22); // beech, oiled
          m.roughness = 0.6;
        } else if (m.name === "chest") {
          m.color = new THREE.Color(0.09, 0.085, 0.08);
          m.roughness = 0.45;
        } else if (m.name === "mouth") {
          m.roughness = 0.95;
        }
        m.needsUpdate = true;
      });
    });
  }, [scene, wood]);
  return <primitive object={scene} />;
}

export default function OrganViewer({ url, labels = [], chest }: { url: string; labels?: ViewerLabel[]; chest?: { x: number; y: number } }) {
  const cx = (chest?.x ?? 1200) / 2;
  const cz = (chest?.y ?? 700) / 2;
  const wood = useMemo(() => makeWoodTexture(), []);
  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-neutral-900">
      <Canvas
        shadows
        camera={{ position: [1600, 1100, 2400], fov: 32, near: 10, far: 20000 }}
        dpr={[1, 2]}
        gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.9 }}
      >
        <color attach="background" args={["#1a1a1d"]} />
        <ambientLight intensity={0.2} />
        <directionalLight position={[-1500, 2600, 1800]} intensity={1.7} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005}>
          <orthographicCamera attach="shadow-camera" args={[-2500, 2500, 2500, -2500, 100, 8000]} />
        </directionalLight>
        <directionalLight position={[2200, 1200, -1500]} intensity={0.5} />
        <Suspense fallback={null}>
          <Environment preset="warehouse" environmentIntensity={0.4} />
          <Bounds fit clip observe margin={1.12}>
            <Organ url={url} wood={wood} />
          </Bounds>
          <ContactShadows position={[cx, -321, cz]} scale={Math.max(cx, cz) * 3.5} blur={2.2} opacity={0.6} far={600} resolution={1024} />
          {labels.map((l, i) => (
            <Html key={i} position={[l.x, l.y + 12, l.z]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
              <span
                className={
                  l.accent
                    ? "rounded border border-neutral-900 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-neutral-900 shadow"
                    : "rounded bg-amber-200/95 px-1 text-[10px] font-medium text-neutral-900 shadow"
                }
              >
                {l.text}
              </span>
            </Html>
          ))}
        </Suspense>
        <OrbitControls makeDefault enablePan={false} minDistance={300} maxDistance={12000} maxPolarAngle={Math.PI / 2 - 0.02} />
      </Canvas>
      <div className="pointer-events-none absolute bottom-3 right-4 text-xs text-white/40">drag to rotate · scroll to zoom</div>
    </div>
  );
}
