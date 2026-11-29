"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Html, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

/**
 * The live 3D of a configuration, the same scene as PipeCreator's viewer: the .glb comes from the render service
 * (/api/configurator/model/<id>), made by PipeCreator's own 3D engine (wood textures, stain, feet, mouths, stoppers),
 * in glTF metres with every pipe as a node "pipe:<n>" (n = drawing order: rank 1, pipe 1..; rank 2, ...).
 *
 * Look modelled on PipeCreator's 3D view ("foto-look"): a strong key light from front-left-above with soft shadows, little
 * ambient light (the shapes stay readable and the abachi stays golden instead of bleached), a light studio backdrop, a matt
 * black chest. The organ turns around the centre of the chest; zoom goes close enough for the mouths.
 * Labels hang on the pipe nodes, so no coordinate conversion is needed. An older API (simple boxes in mm) still works.
 */

export type ViewerLabel = { text: string; node: number; accent?: boolean };

/** Lighting/colour settings; the defaults are the chosen look (tuned against PipeCreator's 3D view). */
export type ViewerLook = {
  env: number; // studio HDR (fill + reflections)
  key: number; // key light
  keySide: number; // degrees: 0 = from the camera, 90 = from the left (as PipeRender --side)
  keyElev: number; // degrees above the horizon (as PipeRender --elev)
  fill: number; // back/fill light
  exposure: number;
  tone: "neutral" | "aces" | "agx";
  tint: [number, number, number]; // multiplies the wood textures (oiled abachi), linear
  ao: number; // ambient occlusion strength 0..1 (GTAO: dark between pipes, under stoppers, at the feet; 0 = off)
  aoRadius: number; // mm
  bg: string; // CSS background of the viewer box
};

export const DEFAULT_LOOK: ViewerLook = {
  env: 0.16,
  key: 3.2,
  keySide: 50,
  keyElev: 32,
  fill: 0.3,
  exposure: 0.85,
  tone: "neutral",
  tint: [0.7, 0.58, 0.4],
  ao: 1,
  aoRadius: 45,
  // as PipeCreator's 3D (u_3DBediening): linear top -> bottom, top = base + 35% white, bottom = base + 45% black;
  // base = warm grey #b4ad9c (Tony 2026-11-29: the neutral grey looked bluish; his own PipeCreator background is #cdcda8)
  bg: "linear-gradient(to bottom, #cecabf 0%, #635f56 100%)",
};

type SceneInfo = {
  tops: Map<number, THREE.Vector3>; // pipe node -> top centre (world, mm)
  box: THREE.Box3; // the whole organ incl. chest (world, mm)
  viewDir?: THREE.Vector3; // PipeCreator's standard view: direction from the target to the eye
  fov?: number;
};

const PIPE_NODE = /^pipe:?(\d+)/; // GLTFLoader may drop the ':' from node names (sanitizeNodeName)

function Organ({ url, look, onInfo }: { url: string; look: ViewerLook; onInfo: (i: SceneInfo) => void }) {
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
    const boxes = new Map<number, THREE.Box3>();
    scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (!(m instanceof THREE.MeshStandardMaterial)) return;
          if (m.userData.baseColor === undefined) m.userData.baseColor = m.color.clone();
          const name = m.name.toLowerCase();
          if (m.map) {
            m.map.generateMipmaps = true;
            m.map.minFilter = THREE.LinearMipmapLinearFilter;
            m.map.anisotropy = maxAniso;
            m.map.needsUpdate = true;
          }
          if (name === "wood" && m.map) {
            m.color.setRGB(look.tint[0], look.tint[1], look.tint[2]);
            m.roughness = 0.62;
          } else if (name === "chest") {
            m.color.setRGB(0.008, 0.008, 0.008);
            m.roughness = 0.88;
            m.metalness = 0;
          } else if (name.includes("plastic")) {
            m.roughness = 0.5;
          } else {
            m.color.copy(m.userData.baseColor as THREE.Color);
          }
          m.envMapIntensity = 1;
          m.needsUpdate = true;
        });
      }
      const nm = (o.userData?.name as string | undefined) ?? o.name;
      const hit = PIPE_NODE.exec(nm) ?? PIPE_NODE.exec(o.name);
      if (hit) {
        const n = Number(hit[1]);
        const b = new THREE.Box3().setFromObject(o);
        if (!b.isEmpty()) boxes.set(n, boxes.has(n) ? boxes.get(n)!.union(b) : b);
      }
    });
    const tops = new Map<number, THREE.Vector3>();
    boxes.forEach((b, n) => tops.set(n, new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2)));
    const box = new THREE.Box3().setFromObject(scene);

    let viewDir: THREE.Vector3 | undefined;
    let fov: number | undefined;
    const c = (gltf.userData as { pipecreator?: { camera?: number[] } } | undefined)?.pipecreator?.camera;
    if (c && c.length >= 10) {
      const d = new THREE.Vector3(c[0] - c[3], c[1] - c[4], c[2] - c[5]);
      if (d.lengthSq() > 1e-12) viewDir = d.normalize();
      fov = c[9];
    }
    onInfo({ tops, box, viewDir, fov });
  }, [gltf, gl, look, onInfo]);
  return <primitive object={gltf.scene} />;
}

/** Start view: PipeCreator's viewing direction, the whole organ in frame; the organ turns around the centre of the chest. */
function CameraSetup({ info, reset }: { info: SceneInfo; reset: number }) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const state = get();
    const camera = state.camera as THREE.PerspectiveCamera;
    const controls = state.controls as OrbitControlsImpl | null;
    const centre = info.box.getCenter(new THREE.Vector3());
    const radius = info.box.getSize(new THREE.Vector3()).length() / 2;
    camera.fov = info.fov && info.fov > 10 && info.fov < 80 ? Math.min(info.fov, 38) : 32;
    const aspect = state.size.width / Math.max(1, state.size.height);
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const dist = (radius / Math.sin(Math.min(vfov, hfov) / 2)) * 0.92;
    const dir = info.viewDir ? info.viewDir.clone() : new THREE.Vector3(0.45, 0.35, 1).normalize();
    camera.near = Math.max(1, radius / 300);
    camera.far = radius * 60;
    camera.position.copy(centre.clone().add(dir.multiplyScalar(dist)));
    camera.lookAt(centre);
    camera.updateProjectionMatrix();
    if (controls) {
      controls.target.copy(centre);
      controls.minDistance = radius * 0.12;
      controls.maxDistance = radius * 6;
      controls.update();
    }
  }, [info, get, reset]);
  return null;
}

/** Panning (right-drag, Shift+left-drag, two fingers) keeps the pivot near the organ: the target may not leave the chest's
 *  box (plus a margin), so the organ can never get lost. */
function PanLimit({ info }: { info: SceneInfo }) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const c = get().controls as OrbitControlsImpl | null;
    if (!c) return;
    const size = info.box.getSize(new THREE.Vector3());
    const margin = Math.max(size.x, size.y, size.z) * 0.15;
    const lim = info.box.clone().expandByScalar(margin);
    const onChange = () => {
      const t = c.target;
      const clamped = t.clone().clamp(lim.min, lim.max);
      if (clamped.distanceToSquared(t) < 1e-6) return;
      const delta = clamped.clone().sub(t);
      t.copy(clamped);
      get().camera.position.add(delta);
    };
    c.addEventListener("change", onChange);
    return () => c.removeEventListener("change", onChange);
  }, [info, get]);
  return null;
}

/** Key light ATTACHED TO THE CAMERA, as in PipeCreator (the organ turns under a fixed light) and PipeRender (--side/--elev
 *  relative to the camera): from front-left-above as seen by the viewer, whatever the angle. A world-fixed light made the
 *  far side flat and the shadow turned along with the organ (Tony). The pipes in front cast their shadows on the pipes
 *  behind; little diffuse light so those shadows read. A soft fill from the back-right (also camera-relative) and a floor
 *  that only shows shadows. */
function Lights({ info, look }: { info: SceneInfo; look: ViewerLook }) {
  const get = useThree((s) => s.get);
  const key = useRef<THREE.DirectionalLight>(null);
  const fill = useRef<THREE.DirectionalLight>(null);
  const centre = info.box.getCenter(new THREE.Vector3());
  const size = info.box.getSize(new THREE.Vector3());
  const r = Math.max(size.x, size.y, size.z);
  const floorY = info.box.min.y;
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  useFrame(() => {
    const { camera, controls } = get();
    const target = (controls as OrbitControlsImpl | null)?.target ?? centre;
    const view = camera.position.clone().sub(target).setY(0);
    if (view.lengthSq() < 1e-9) view.set(0, 0, 1);
    view.normalize();
    const left = new THREE.Vector3().crossVectors(view, up).normalize(); // left as seen from the camera (view points to the camera)
    const side = THREE.MathUtils.degToRad(look.keySide);
    const elev = THREE.MathUtils.degToRad(look.keyElev);
    const k = key.current;
    if (k) {
      const dir = view.clone().multiplyScalar(Math.cos(side)).add(left.clone().multiplyScalar(Math.sin(side))).normalize();
      dir.multiplyScalar(Math.cos(elev)).setY(Math.sin(elev)).normalize();
      k.position.copy(target).addScaledVector(dir, r * 2);
      k.target.position.copy(target);
      k.target.updateMatrixWorld();
    }
    const f = fill.current;
    if (f) {
      const dir = view.clone().multiplyScalar(-0.6).addScaledVector(left, -0.8).normalize().setY(0.6).normalize();
      f.position.copy(target).addScaledVector(dir, r * 2);
      f.target.position.copy(target);
      f.target.updateMatrixWorld();
    }
  });
  return (
    <>
      <directionalLight
        ref={key}
        intensity={look.key}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0004}
        shadow-normalBias={r * 0.0004}
        shadow-radius={2.5}
      >
        <orthographicCamera attach="shadow-camera" args={[-r * 1.3, r * 1.3, r * 1.3, -r * 1.3, r * 0.2, r * 5]} />
      </directionalLight>
      <directionalLight ref={fill} intensity={look.fill} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[centre.x, floorY - 0.5, centre.z]} receiveShadow>
        <planeGeometry args={[r * 14, r * 14]} />
        <shadowMaterial transparent opacity={0.3} />
      </mesh>
      <ContactShadows position={[centre.x, floorY - 0.2, centre.z]} scale={r * 3} blur={2.2} opacity={0.55} far={r * 0.35} resolution={1024} />
    </>
  );
}

/** Ambient occlusion (three.js GTAO, part of three itself): render -> GTAO -> output (tone mapping + sRGB). Takes over
 *  the rendering (useFrame priority 1). Alpha survives, so the CSS backdrop still shows. */
function Effects({ look }: { look: ViewerLook }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  // the composer is ours (not a hook value): kept in a ref, built/disposed with the renderer, scene and camera
  const fx = useRef<{ c: EffectComposer; ao: GTAOPass } | null>(null);
  useEffect(() => {
    const rt = new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType });
    const c = new EffectComposer(gl, rt);
    c.addPass(new RenderPass(scene, camera));
    const ao = new GTAOPass(scene, camera, 1, 1);
    ao.output = GTAOPass.OUTPUT.Default;
    c.addPass(ao);
    c.addPass(new OutputPass());
    fx.current = { c, ao };
    return () => {
      fx.current = null;
      c.dispose();
    };
  }, [gl, scene, camera]);
  useEffect(() => {
    const f = fx.current;
    if (!f) return;
    f.c.setPixelRatio(gl.getPixelRatio());
    f.c.setSize(size.width, size.height);
  }, [gl, size, scene, camera]);
  useEffect(() => {
    const f = fx.current;
    if (!f) return;
    f.ao.enabled = look.ao > 0;
    f.ao.blendIntensity = look.ao;
    f.ao.updateGtaoMaterial({ radius: look.aoRadius, thickness: look.aoRadius, distanceExponent: 1.5, scale: 1, samples: 16 });
    f.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
  }, [look, gl, scene, camera]);
  useFrame(() => {
    if (fx.current) fx.current.c.render();
    else gl.render(scene, camera);
  }, 1);
  return null;
}

/** Wheel zoom, eased, PROPORTIONAL to the wheel delta but capped per event: a standard notch (deltaY 100..120) = ~10%;
 *  high-resolution / smooth-scrolling mice send many small events per notch (Windows gives them to the FOCUSED window
 *  only: "perfect without focus, too coarse with focus") and those add up to the same ~10%; a huge delta is capped. */
function WheelZoom({ reset }: { reset: number }) {
  const get = useThree((s) => s.get);
  const goal = useRef<number | null>(null);
  useEffect(() => {
    goal.current = null;
  }, [reset]);
  useEffect(() => {
    const el = get().gl.domElement;
    const onWheel = (e: WheelEvent) => {
      const { camera, controls } = get();
      const c = controls as OrbitControlsImpl | null;
      if (!c) return;
      e.preventDefault();
      e.stopPropagation(); // OrbitControls (on the parent) must not zoom too: its zoom stays enabled for pinch on touch screens
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 33; // lines (Firefox)
      else if (e.deltaMode === 2) d *= 400; // pages
      d = THREE.MathUtils.clamp(d, -120, 120);
      const now = goal.current ?? camera.position.distanceTo(c.target);
      const next = now * Math.exp(d * 0.0009); // 100 -> x1.094, 120 -> x1.114
      goal.current = THREE.MathUtils.clamp(next, c.minDistance, c.maxDistance);
    };
    el.addEventListener("wheel", onWheel, { passive: false, capture: true });
    return () => el.removeEventListener("wheel", onWheel, { capture: true });
  }, [get]);
  useFrame(() => {
    const g = goal.current;
    if (g === null) return;
    const { camera, controls } = get();
    const c = controls as OrbitControlsImpl | null;
    if (!c) return;
    const offset = camera.position.clone().sub(c.target);
    const d = offset.length();
    if (Math.abs(d - g) < g * 0.002) {
      goal.current = null;
      return;
    }
    offset.setLength(d + (g - d) * 0.22);
    camera.position.copy(c.target).add(offset);
    c.update();
  });
  return null;
}

function ToneMapping({ look }: { look: ViewerLook }) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const gl = get().gl;
    gl.toneMapping = look.tone === "aces" ? THREE.ACESFilmicToneMapping : look.tone === "agx" ? THREE.AgXToneMapping : THREE.NeutralToneMapping;
    gl.toneMappingExposure = look.exposure;
  }, [look, get]);
  return null;
}

export default function OrganViewer({ url, labels = [], look = DEFAULT_LOOK }: { url: string; labels?: ViewerLabel[]; look?: ViewerLook }) {
  const [info, setInfo] = useState<SceneInfo | null>(null);
  const [reset, setReset] = useState(0);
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
    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl" style={{ background: look.bg }} onDoubleClick={() => setReset((n) => n + 1)}>
      <Canvas shadows="soft" camera={{ position: [1600, 1100, 2400], fov: 32, near: 1, far: 100000 }} dpr={[1, 2]} gl={{ alpha: true, antialias: true }}>
        <ToneMapping look={look} />
        <Effects look={look} />
        <Suspense fallback={null}>
          <Environment files="/configurator/studio.hdr" environmentIntensity={look.env} />
          <Organ url={url} look={look} onInfo={setInfo} />
          {info && <Lights info={info} look={look} />}
          {info && <CameraSetup info={info} reset={reset} />}
          {info && <PanLimit info={info} />}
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
        <OrbitControls makeDefault enablePan screenSpacePanning panSpeed={0.8} enableDamping dampingFactor={0.08} maxPolarAngle={Math.PI / 2 - 0.03} />
        <WheelZoom reset={reset} />
      </Canvas>
      {!info && <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-neutral-800">Loading the 3D model…</div>}
      <div className="pointer-events-none absolute bottom-3 right-4 text-xs text-white/60">drag to rotate · right-drag to pan · scroll to zoom · double-click to reset</div>
    </div>
  );
}
