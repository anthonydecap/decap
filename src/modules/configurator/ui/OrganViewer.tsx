"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Html, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

/**
 * The live 3D of a configuration, the same scene as PipeCreator's viewer: the .glb comes from the render service
 * (/api/configurator/model/<id>), made by PipeCreator's own 3D engine (wood textures, stain, feet, mouths, stoppers),
 * in glTF metres with every pipe as a node "pipe:<n>" (n = drawing order: rank 1, pipe 1..; rank 2, ...). Shown with
 * the studio HDR of PipeRender, PBR-Neutral tone mapping (as PipeRender), soft shadows and mipmapped textures (no
 * grain at a distance). The start view is PipeCreator's standard view (extras.pipecreator.camera). Labels hang on the
 * pipe nodes, so no coordinate conversion is needed. An older API (simple boxes in mm) still works: units are detected.
 */

export type ViewerLabel = { text: string; node: number; accent?: boolean };

type SceneInfo = {
  tops: Map<number, THREE.Vector3>; // pipe node -> top centre (world, mm)
  box: THREE.Box3; // the whole organ (world, mm)
  cam?: { eye: THREE.Vector3; target: THREE.Vector3; fov: number };
};

const PIPE_NODE = /^pipe:?(\d+)/; // GLTFLoader may drop the ':' from node names (sanitizeNodeName)

function Organ({ url, onInfo }: { url: string; onInfo: (i: SceneInfo) => void }) {
  const gltf = useGLTF(url);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const scene = gltf.scene;
    // units: the engine writes metres, the simple API millimetres
    scene.scale.setScalar(1);
    scene.updateMatrixWorld(true);
    const raw = new THREE.Box3().setFromObject(scene);
    const size = raw.getSize(new THREE.Vector3());
    const k = Math.max(size.x, size.y, size.z) < 50 ? 1000 : 1;
    scene.scale.setScalar(k);
    scene.updateMatrixWorld(true);

    const maxAniso = gl.capabilities.getMaxAnisotropy();
    const tops = new Map<number, THREE.Vector3>();
    const boxes = new Map<number, THREE.Box3>();
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (!(m instanceof THREE.MeshStandardMaterial)) return;
          if (m.map) {
            m.map.generateMipmaps = true;
            m.map.minFilter = THREE.LinearMipmapLinearFilter;
            m.map.anisotropy = maxAniso;
            m.map.needsUpdate = true;
          }
          m.envMapIntensity = 1;
          m.needsUpdate = true;
        });
      }
      const name = (o.userData?.name as string | undefined) ?? o.name;
      const hit = PIPE_NODE.exec(name) ?? PIPE_NODE.exec(o.name);
      if (hit) {
        const n = Number(hit[1]);
        const b = new THREE.Box3().setFromObject(o);
        if (!b.isEmpty()) boxes.set(n, boxes.has(n) ? boxes.get(n)!.union(b) : b);
      }
    });
    boxes.forEach((b, n) => tops.set(n, new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2)));
    const box = new THREE.Box3().setFromObject(scene);

    let cam: SceneInfo["cam"];
    const c = (gltf.userData as { pipecreator?: { camera?: number[] } } | undefined)?.pipecreator?.camera;
    if (k === 1000 && c && c.length >= 10) {
      cam = { eye: new THREE.Vector3(c[0], c[1], c[2]).multiplyScalar(k), target: new THREE.Vector3(c[3], c[4], c[5]).multiplyScalar(k), fov: c[9] };
    }
    onInfo({ tops, box, cam });
  }, [gltf, gl, onInfo]);
  return <primitive object={gltf.scene} />;
}

/** Start view: PipeCreator's standard view if the model carries it, else front-right-above framing the whole organ. */
function CameraSetup({ info }: { info: SceneInfo }) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    // camera and controls are three.js objects that r3f owns; set them up imperatively from the store (not from hook values)
    const state = get();
    const camera = state.camera as THREE.PerspectiveCamera;
    const controls = state.controls as OrbitControlsImpl | null;
    const centre = info.box.getCenter(new THREE.Vector3());
    const size = info.box.getSize(new THREE.Vector3()).length();
    camera.near = Math.max(1, size / 500);
    camera.far = size * 50;
    if (info.cam) {
      camera.fov = info.cam.fov;
      camera.position.copy(info.cam.eye);
      camera.lookAt(info.cam.target);
      if (controls) controls.target.copy(info.cam.target);
    } else {
      camera.fov = 32;
      camera.position.copy(centre.clone().add(new THREE.Vector3(0.55, 0.45, 1).normalize().multiplyScalar(size * 1.5)));
      camera.lookAt(centre);
      if (controls) controls.target.copy(centre);
    }
    camera.updateProjectionMatrix();
    if (controls) {
      controls.minDistance = size * 0.25;
      controls.maxDistance = size * 5;
      controls.update();
    }
  }, [info, get]);
  return null;
}

/** Key light from front-left-above with a shadow map sized to the organ, a soft fill, a floor that only shows shadows. */
function Lights({ info }: { info: SceneInfo }) {
  const centre = info.box.getCenter(new THREE.Vector3());
  const size = info.box.getSize(new THREE.Vector3());
  const r = Math.max(size.x, size.y, size.z);
  const key = centre.clone().add(new THREE.Vector3(-0.8, 1.3, 1.1).multiplyScalar(r * 1.6));
  const floorY = info.box.min.y;
  return (
    <>
      <directionalLight
        position={key.toArray()}
        intensity={2.2}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.02 * r * 0.001}
        shadow-radius={4}
      >
        <orthographicCamera attach="shadow-camera" args={[-r * 1.4, r * 1.4, r * 1.4, -r * 1.4, r * 0.1, r * 6]} />
        <object3D attach="target" position={centre.toArray()} />
      </directionalLight>
      <directionalLight position={centre.clone().add(new THREE.Vector3(1.2, 0.6, -0.4).multiplyScalar(r * 1.6)).toArray()} intensity={0.35} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[centre.x, floorY - 0.5, centre.z]} receiveShadow>
        <planeGeometry args={[r * 12, r * 12]} />
        <shadowMaterial transparent opacity={0.32} />
      </mesh>
      <ContactShadows position={[centre.x, floorY - 0.2, centre.z]} scale={r * 3} blur={2.4} opacity={0.5} far={r * 0.4} resolution={1024} />
    </>
  );
}

export default function OrganViewer({ url, labels = [] }: { url: string; labels?: ViewerLabel[] }) {
  const [info, setInfo] = useState<SceneInfo | null>(null);
  const placed = useMemo(
    () =>
      info
        ? labels.flatMap((l) => {
            const p = info.tops.get(l.node);
            return p ? [{ ...l, p }] : [];
          })
        : [],
    [labels, info],
  );
  const lift = info ? info.box.getSize(new THREE.Vector3()).y * 0.02 : 10;
  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_35%,#6f736f_0%,#4b4e4b_55%,#2b2d2b_100%)]">
      <Canvas
        shadows="soft"
        camera={{ position: [1600, 1100, 2400], fov: 32, near: 1, far: 100000 }}
        dpr={[1, 2]}
        gl={{ alpha: true, antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.0 }}
      >
        <Suspense fallback={null}>
          <Environment files="/configurator/studio.hdr" environmentIntensity={0.85} />
          <Organ url={url} onInfo={setInfo} />
          {info && <Lights info={info} />}
          {info && <CameraSetup info={info} />}
          {placed.map((l, i) => (
            <Html key={i} position={[l.p.x, l.p.y + lift, l.p.z]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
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
        <OrbitControls makeDefault enablePan={false} enableDamping dampingFactor={0.08} maxPolarAngle={Math.PI / 2 - 0.03} />
      </Canvas>
      {!info && <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-white/70">Loading the 3D model…</div>}
      <div className="pointer-events-none absolute bottom-3 right-4 text-xs text-white/50">drag to rotate · scroll to zoom</div>
    </div>
  );
}
