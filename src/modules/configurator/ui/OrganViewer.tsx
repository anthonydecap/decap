"use client";

import { Suspense, useEffect } from "react";
import { Canvas } from "@react-three/fiber";
import { Bounds, Environment, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";

/**
 * The 3D of a configuration: a .glb from /api/configurator/model/<id> (boxes per pipe + the chest, millimetres,
 * Y up). Loaded client-side only (see ConfiguratorApp: next/dynamic with ssr:false), same stack as the core3D slice.
 */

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

export default function OrganViewer({ url }: { url: string }) {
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
        </Suspense>
        <OrbitControls makeDefault enablePan={false} minDistance={300} maxDistance={12000} />
      </Canvas>
      <div className="pointer-events-none absolute bottom-3 right-4 text-xs text-white/40">drag to rotate · scroll to zoom</div>
    </div>
  );
}
