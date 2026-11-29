"use client";

import { Suspense, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import { Bounds, Environment, Html, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";

/**
 * The 3D of a configuration: a .glb from /api/configurator/model/<id> (boxes per pipe + the chest, millimetres,
 * Y up, X from the left edge of the panel, Z from the back wall). Loaded client-side only (ConfiguratorApp: next/dynamic
 * with ssr:false), same stack as the core3D slice. `labels` puts a small tag above a pipe top (pipe numbers of the rank
 * being placed, the same numbers used in a custom order).
 */

export type ViewerLabel = { text: string; x: number; y: number; z: number; accent?: boolean };

function Organ({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  useEffect(() => {
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
  }, [scene]);
  return <primitive object={scene} />;
}

export default function OrganViewer({ url, labels = [] }: { url: string; labels?: ViewerLabel[] }) {
  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-neutral-950">
      <Canvas shadows camera={{ position: [1600, 1400, 2200], fov: 35, near: 10, far: 20000 }} dpr={[1, 2]}>
        <color attach="background" args={["#0a0a0a"]} />
        <ambientLight intensity={0.35} />
        <directionalLight position={[2000, 3000, 1500]} intensity={1.4} castShadow />
        <Suspense fallback={null}>
          <Environment preset="studio" />
          <Bounds fit clip observe margin={1.15}>
            <Organ url={url} />
          </Bounds>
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
        <OrbitControls makeDefault enablePan={false} minDistance={300} maxDistance={12000} />
      </Canvas>
      <div className="pointer-events-none absolute bottom-3 right-4 text-xs text-white/40">drag to rotate · scroll to zoom</div>
    </div>
  );
}
