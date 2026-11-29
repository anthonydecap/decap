"use client";

import { Suspense, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import { Bounds, ContactShadows, Environment, Html, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";

/**
 * The 3D of a configuration: a .glb from /api/configurator/model/<id> (pipes with foot, mouth, stopper; chest; mm,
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

export default function OrganViewer({ url, labels = [], chest }: { url: string; labels?: ViewerLabel[]; chest?: { x: number; y: number } }) {
  const cx = (chest?.x ?? 1200) / 2;
  const cz = (chest?.y ?? 700) / 2;
  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-neutral-900">
      <Canvas
        shadows
        camera={{ position: [1600, 1100, 2400], fov: 32, near: 10, far: 20000 }}
        dpr={[1, 2]}
        gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.85 }}
      >
        <color attach="background" args={["#17171a"]} />
        {/* soft key + fill, not the washed-out look of a bright studio map on flat boxes */}
        <ambientLight intensity={0.25} />
        <directionalLight position={[-1500, 2600, 1800]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005}>
          <orthographicCamera attach="shadow-camera" args={[-2500, 2500, 2500, -2500, 100, 8000]} />
        </directionalLight>
        <directionalLight position={[2200, 1200, -1500]} intensity={0.45} />
        <Suspense fallback={null}>
          <Environment preset="warehouse" environmentIntensity={0.35} />
          <Bounds fit clip observe margin={1.12}>
            <Organ url={url} />
          </Bounds>
          <ContactShadows position={[cx, -321, cz]} scale={Math.max(cx, cz) * 3.5} blur={2.2} opacity={0.55} far={600} resolution={1024} />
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
