"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Html, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { buildOrganScene, PIPECREATOR_VIEW, type OrganBuild } from "../three/organScene";

/**
 * The live 3D of a configuration, the same scene as PipeCreator's viewer. [2026-12-02] Built in the browser (prop `build`,
 * three/organScene.ts: the pipe library + the flightcase, both from PipeCreator); a .glb from the render service (prop
 * `url`) still works. Every pipe is a node "pipe:<n>" (n = drawing order: rank 1, pipe 1..; rank 2, ...).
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

/** A person for scale, next to the chest (Tony 2026-11-29): a figure exported from Fusion with tools/fusion/DecapExportGlb
 *  (glTF metres, Y up, the figure's face towards +Z = Fusion's Front view), as a static file. Missing file = no figure.
 *  One matt clay colour, feet on the floor, at the LEFT of the chest as the start view shows it, its front in line with
 *  the front of the chest and facing the same way as the organ (the front = the side the start camera looks at). */
const FIGURE_URL = "/configurator/person.glb";
const FIGURE_GAP = 300; // mm between the chest and the person
const FIGURE_BACK = 300; // mm: the person stands this far behind the front of the chest (Tony 2026-11-29)
const FIGURE_HEIGHT = 1780; // mm: the person is always scaled to this height (Tony 2026-11-29: the scan was 1888)
const FIGURE_YAW = 0; // degrees around the vertical: turns the figure to face the same way as the organ front
type FigureInfo = { object: THREE.Object3D; size: THREE.Vector3 };

function useFigure(): FigureInfo | null {
  const [fig, setFig] = useState<FigureInfo | null>(null);
  useEffect(() => {
    let dead = false;
    // [2026-12-03, website] person.glb is meshopt-compressed
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(
      FIGURE_URL,
      (g) => {
        if (dead) return;
        const s = g.scene;
        s.rotation.y = THREE.MathUtils.degToRad(FIGURE_YAW);
        s.updateMatrixWorld(true);
        const raw = new THREE.Box3().setFromObject(s);
        const rawSize = raw.getSize(new THREE.Vector3());
        if (raw.isEmpty() || rawSize.y <= 0) return;
        s.scale.setScalar(FIGURE_HEIGHT / rawSize.y); // a standard person, whatever the size/units in the file
        s.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(s);
        // feet on y = 0, centred on x/z: the group around it is placed beside the chest
        s.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
        // double-sided: the light figure (vertex clustering) has thin parts (collar) whose facets may face inward
        const clay = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.62, 0.6, 0.56), roughness: 0.85, metalness: 0, side: THREE.DoubleSide });
        s.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          if (!o.geometry.getAttribute("normal")) o.geometry.computeVertexNormals();
          o.material = clay;
          o.castShadow = true;
          o.receiveShadow = true;
        });
        const root = new THREE.Group();
        root.add(s);
        setFig({ object: root, size: b.getSize(new THREE.Vector3()) });
      },
      undefined,
      () => {}, // no figure file: nothing
    );
    return () => {
      dead = true;
    };
  }, []);
  return fig;
}

const DEFAULT_VIEW = new THREE.Vector3(0.45, 0.35, 1).normalize(); // when the .glb has no PipeCreator camera

const PIPE_NODE = /^pipe:?(\d+)/; // GLTFLoader may drop the ':' from node names (sanitizeNodeName)

/** Pipe nodes n with from <= n <= to stay visible, the other pipes are hidden ('Show only this rank'); null = all. */
export type NodeRange = { from: number; to: number } | null;

/** 'Show only this rank' (as PipeCreator's 3D panel): the pipes of the other ranks hidden, chest and person stay. */
function showOnly(scene: THREE.Object3D, onlyNodes: NodeRange) {
  scene.traverse((o) => {
    const nm = (o.userData?.name as string | undefined) ?? o.name;
    const hit = PIPE_NODE.exec(nm) ?? PIPE_NODE.exec(o.name);
    if (!hit) return;
    const n = Number(hit[1]);
    o.visible = !onlyNodes || (n >= onlyNodes.from && n <= onlyNodes.to);
  });
}

/** The model as loaded from PipeCreator's render service (kept for an API host that still serves models). */
function Organ({ url, look, onInfo, onlyNodes }: { url: string; look: ViewerLook; onInfo: (i: SceneInfo) => void; onlyNodes: NodeRange }) {
  const gltf = useGLTF(url);
  const gl = useThree((s) => s.gl);
  useEffect(() => showOnly(gltf.scene, onlyNodes), [gltf, onlyNodes]);
  useEffect(() => {
    const c = (gltf.userData as { pipecreator?: { camera?: number[] } } | undefined)?.pipecreator?.camera;
    onInfo(prepareScene(gltf.scene, gl, look, c));
  }, [gltf, gl, look, onInfo]);
  return <primitive object={gltf.scene} />;
}

/** [2026-12-02] The organ built in the browser (three/organScene.ts): pipes from the pipe library on the places the engine
 *  gives, the chest + flightcase from flightcase.ts. Rebuilt when the configuration changes; the old scene stays on
 *  screen until the new one is ready. */
function BuiltOrgan({ build, look, onInfo, onlyNodes }: { build: OrganBuild; look: ViewerLook; onInfo: (i: SceneInfo) => void; onlyNodes: NodeRange }) {
  const gl = useThree((s) => s.gl);
  const [scene, setScene] = useState<THREE.Group | null>(null);
  useEffect(() => {
    let dead = false;
    buildOrganScene(build).then(
      (s) => {
        if (!dead) setScene(s);
      },
      (e) => console.error("configurator 3D:", e),
    );
    return () => {
      dead = true;
    };
  }, [build]);
  // the chest meshes are made per build: free them when the scene is replaced (pipes and parts share the library meshes)
  useEffect(
    () => () => {
      scene?.children.forEach((o) => {
        if (o instanceof THREE.Mesh && o.name.startsWith("chest:")) o.geometry.dispose();
      });
    },
    [scene],
  );
  useEffect(() => {
    if (scene) showOnly(scene, onlyNodes);
  }, [scene, onlyNodes]);
  useEffect(() => {
    if (!scene) return;
    const info = prepareScene(scene, gl, look);
    // [2026-12-04, website] a build may bring its own start view (the pipe row on the organ pipes page looks from the front)
    const viewDir = build.view ? new THREE.Vector3(...build.view).normalize() : PIPECREATOR_VIEW.clone();
    onInfo({ ...info, viewDir, fov: 45 });
  }, [scene, gl, look, onInfo, build.view]);
  return scene ? <primitive object={scene} /> : null;
}

/** Materials, units and the pipe tops of a scene with PipeCreator's names (the loaded model or the one built here). */
function prepareScene(scene: THREE.Object3D, gl: THREE.WebGLRenderer, look: ViewerLook, camera?: number[]): SceneInfo {
  {
    // units: the engine writes metres, the simple API and the built scene millimetres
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
          // as a hex number: a Color in userData turns into a number anyway when the material is cloned (toJSON)
          if (m.userData.baseColor === undefined) m.userData.baseColor = m.color.getHex();
          const name = m.name.toLowerCase();
          if (m.map) {
            m.map.generateMipmaps = true;
            m.map.minFilter = THREE.LinearMipmapLinearFilter;
            m.map.anisotropy = maxAniso;
            m.map.needsUpdate = true;
          }
          // the look's tint only on natural wood: 'stained wood' carries its stain in the texture, the chest keeps the
          // colour the visitor chose (black by default)
          if (name === "wood" && m.map) {
            m.color.setRGB(look.tint[0], look.tint[1], look.tint[2]);
            m.roughness = 0.62;
          } else if (name === "chest") {
            m.color.setHex(m.userData.baseColor as number);
            m.roughness = 0.88;
            m.metalness = 0;
          } else if (name.includes("plastic")) {
            m.roughness = 0.5;
          } else {
            m.color.setHex(m.userData.baseColor as number);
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
    const c = camera;
    if (c && c.length >= 10) {
      const d = new THREE.Vector3(c[0] - c[3], c[1] - c[4], c[2] - c[5]);
      if (d.lengthSq() > 1e-12) viewDir = d.normalize();
      fov = c[9];
    }
    return { tops, box, viewDir, fov };
  }
}

/** Start view: PipeCreator's viewing direction, the whole organ in frame; the organ turns around the centre of the chest. */
function CameraSetup({ info, frame, reset }: { info: SceneInfo; frame: THREE.Box3; reset: number }) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const state = get();
    const camera = state.camera as THREE.PerspectiveCamera;
    const controls = state.controls as OrbitControlsImpl | null;
    const centre = info.box.getCenter(new THREE.Vector3());
    // everything in the frame (the organ, and the person if shown) stays in view around the chest centre
    let radius = 0;
    for (let h = 0; h < 8; h++) {
      const p = new THREE.Vector3(h & 1 ? frame.max.x : frame.min.x, h & 2 ? frame.max.y : frame.min.y, h & 4 ? frame.max.z : frame.min.z);
      radius = Math.max(radius, p.distanceTo(centre));
    }
    camera.fov = info.fov && info.fov > 10 && info.fov < 80 ? Math.min(info.fov, 38) : 32;
    const aspect = state.size.width / Math.max(1, state.size.height);
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const dist = (radius / Math.sin(Math.min(vfov, hfov) / 2)) * 0.92;
    const dir = (info.viewDir ?? DEFAULT_VIEW).clone();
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
  }, [info, frame, get, reset]);
  return null;
}

/** Panning (right-drag, Shift+left-drag, two fingers) keeps the pivot near the organ: the target may not leave the chest's
 *  box (plus a margin), so the organ can never get lost. */
function PanLimit({ frame }: { frame: THREE.Box3 }) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const c = get().controls as OrbitControlsImpl | null;
    if (!c) return;
    const size = frame.getSize(new THREE.Vector3());
    const margin = Math.max(size.x, size.y, size.z) * 0.15;
    const lim = frame.clone().expandByScalar(margin);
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
  }, [frame, get]);
  return null;
}

/** Key light ATTACHED TO THE CAMERA, as in PipeCreator (the organ turns under a fixed light) and PipeRender (--side/--elev
 *  relative to the camera): from front-left-above as seen by the viewer, whatever the angle. A world-fixed light made the
 *  far side flat and the shadow turned along with the organ (Tony). The pipes in front cast their shadows on the pipes
 *  behind; little diffuse light so those shadows read. A soft fill from the back-right (also camera-relative) and a floor
 *  that only shows shadows. (drei's ContactShadows is NOT used: it put its shadow mirrored front-to-back on the floor - not
 *  visible under the chest, but the person for scale got a dark blob on the wrong side; GTAO gives the contact darkness.) */
function Lights({ info, frame, look, shadowSize = 4096 }: { info: SceneInfo; frame: THREE.Box3; look: ViewerLook; shadowSize?: number }) {
  const get = useThree((s) => s.get);
  const key = useRef<THREE.DirectionalLight>(null);
  const fill = useRef<THREE.DirectionalLight>(null);
  const centre = info.box.getCenter(new THREE.Vector3());
  const size = frame.getSize(new THREE.Vector3());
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
        shadow-mapSize={[shadowSize, shadowSize]}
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
    </>
  );
}

/** The render of a renderer with its effects (set by Effects), for a capture outside the frame loop. */
const composerRender = new WeakMap<THREE.WebGLRenderer, () => void>();

/** [2026-12-02] 'Print image': renders a frame on demand and gives the canvas as a PNG data URL (read right after the
 *  render, so no preserveDrawingBuffer is needed). The capture function is handed to the page through `register`. */
function Capture({ register }: { register: (fn: () => string | null) => void }) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    register(() => {
      const { gl, scene, camera } = get();
      const fx = composerRender.get(gl);
      if (fx) fx();
      else gl.render(scene, camera);
      try {
        return gl.domElement.toDataURL("image/png");
      } catch {
        return null;
      }
    });
  }, [get, register]);
  return null;
}

/** Ambient occlusion (three.js GTAO, part of three itself): render -> GTAO -> output (tone mapping + sRGB). Takes over
 *  the rendering (useFrame priority 1). Alpha survives, so the CSS backdrop still shows. */
function Effects({ look }: { look: ViewerLook }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  // [2026-12-06, website] only the pixel size: R3F's size also carries the canvas's position on the page, and resizing
  // the composer whenever that changed (every scroll step in Safari) reallocated its render targets (flicker, GPU work)
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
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
    composerRender.set(gl, () => c.render());
    return () => {
      fx.current = null;
      composerRender.delete(gl);
      c.dispose();
    };
  }, [gl, scene, camera]);
  useEffect(() => {
    const f = fx.current;
    if (!f) return;
    f.c.setPixelRatio(gl.getPixelRatio());
    f.c.setSize(width, height);
  }, [gl, width, height, scene, camera]);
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
function WheelZoom({ reset, modifierOnly = false }: { reset: number; modifierOnly?: boolean }) {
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
      // [2026-12-05, website] embedded in a long page: a plain wheel scrolls the page; Ctrl/Cmd + wheel (and a trackpad
      // pinch, which the browser sends as Ctrl + wheel) zooms. OrbitControls must not get the plain wheel either.
      if (modifierOnly && !e.ctrlKey && !e.metaKey) {
        e.stopPropagation();
        return;
      }
      e.preventDefault();
      e.stopPropagation(); // OrbitControls (on the parent) must not zoom too: its zoom stays enabled for pinch on touch screens
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 33; // lines (Firefox)
      if (modifierOnly && e.ctrlKey && Math.abs(d) < 40) d *= 4; // a trackpad pinch sends small deltas
      else if (e.deltaMode === 2) d *= 400; // pages
      d = THREE.MathUtils.clamp(d, -120, 120);
      const now = goal.current ?? camera.position.distanceTo(c.target);
      const next = now * Math.exp(d * 0.0009); // 100 -> x1.094, 120 -> x1.114
      goal.current = THREE.MathUtils.clamp(next, c.minDistance, c.maxDistance);
      get().invalidate(); // [2026-12-06, website] on demand (embedded): the zoom asks for its own frames
    };
    el.addEventListener("wheel", onWheel, { passive: false, capture: true });
    return () => el.removeEventListener("wheel", onWheel, { capture: true });
  }, [get, modifierOnly]);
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
    get().invalidate();
  });
  return null;
}

/** [2026-12-06, website] Rendering on demand (embedded): a frame is drawn only when something changes. OrbitControls asks
 *  for frames while it turns and eases out, the wheel zoom too; this asks for a few when the scene or the view is set up
 *  (a new row, a stain, the start view, a reset), so shadows and ambient occlusion settle on the new picture. */
function RenderOnChange({ deps }: { deps: unknown[] }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
    const ids = [60, 200, 600].map((ms) => window.setTimeout(() => invalidate(), ms));
    return () => ids.forEach((id) => window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invalidate, ...deps]);
  return null;
}

/** [2026-12-05, website] Embedded in a long page on a touch screen: one finger scrolls the page, two fingers turn and
 *  zoom (OrbitControls sets touch-action: none on the canvas, which would trap the page's scrolling). */
function TouchScroll() {
  const get = useThree((s) => s.get);
  const controls = useThree((s) => s.controls);
  useEffect(() => {
    // after OrbitControls has connected: it sets touch-action: none on the element it listens to (R3F's event source,
    // the div around the canvas), which blocks the page's scrolling for everything inside it
    if (!controls) return;
    const { gl, events } = get();
    for (const el of [gl.domElement, events.connected as HTMLElement | undefined]) if (el?.style) el.style.touchAction = "pan-y";
  }, [controls, get]);
  return null;
}
/** [2026-12-05, website] embedded: no one-finger turning (one finger scrolls the page), two fingers turn and zoom. */
const EMBEDDED_TOUCHES = { ONE: -1 as unknown as THREE.TOUCH, TWO: THREE.TOUCH.DOLLY_ROTATE };

function ToneMapping({ look }: { look: ViewerLook }) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const gl = get().gl;
    gl.toneMapping = look.tone === "aces" ? THREE.ACESFilmicToneMapping : look.tone === "agx" ? THREE.AgXToneMapping : THREE.NeutralToneMapping;
    gl.toneMappingExposure = look.exposure;
  }, [look, get]);
  return null;
}

export default function OrganViewer({
  url,
  build,
  labels = [],
  look = DEFAULT_LOOK,
  onlyNodes = null,
  onCapture,
  showFigure,
  embedded = false,
}: {
  url?: string;
  build?: OrganBuild;
  labels?: ViewerLabel[];
  look?: ViewerLook;
  onlyNodes?: NodeRange;
  /** receives a function that returns the current 3D view as a PNG data URL ('Print image') */
  onCapture?: (fn: () => string | null) => void;
  /** [2026-12-03, website] the person for scale shown or not, set from outside (the website's tool dock); when given,
   *  the viewer's own "Person for scale" button is left out. Not given = the viewer's own button, as before. */
  showFigure?: boolean;
  /** [2026-12-05, website] the viewer sits in a long page (the organ pipes page): the wheel and one finger scroll the
   *  page; Ctrl/Cmd + wheel, a pinch or two fingers turn and zoom. Not given = the configurator page, as before. */
  embedded?: boolean;
}) {
  const [info, setInfo] = useState<SceneInfo | null>(null);
  // [2026-12-05, website] no rendering while the viewer is off screen: the effects run every frame and would keep the
  // GPU busy (and the rest of the page janky) while the visitor reads elsewhere
  const boxRef = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => setOnScreen(e.some((x) => x.isIntersecting)), { rootMargin: "100px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const [reset, setReset] = useState(0);
  const fig = useFigure();
  const [ownShowFig, setShowFig] = useState(true);
  const showFig = showFigure ?? ownShowFig;
  // the person: on the floor at the LEFT of the chest as the start view shows it, FIGURE_BACK behind the chest front,
  // facing the same way as the organ. "Front" = the chest side the start camera looks at (the dominant horizontal axis).
  const figPlace = useMemo(() => {
    if (!info || !fig) return null;
    const v = (info.viewDir ?? DEFAULT_VIEW).clone().setY(0);
    const front = Math.abs(v.x) > Math.abs(v.z) ? new THREE.Vector3(Math.sign(v.x), 0, 0) : new THREE.Vector3(0, 0, v.z < 0 ? -1 : 1);
    const left = new THREE.Vector3().crossVectors(front, new THREE.Vector3(0, 1, 0)); // left as seen from the front
    const yaw = Math.atan2(front.x, front.z); // turns the figure's +Z (its face) towards the front
    const turned = Math.abs(front.x) > 0.5;
    const half = new THREE.Vector3((turned ? fig.size.z : fig.size.x) / 2, 0, (turned ? fig.size.x : fig.size.z) / 2); // world x/z
    const ext = info.box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    const p = info.box
      .getCenter(new THREE.Vector3())
      .addScaledVector(left, Math.abs(left.dot(ext)) + FIGURE_GAP + Math.abs(left.dot(half)))
      .addScaledVector(front, Math.abs(front.dot(ext)) - Math.abs(front.dot(half)) - FIGURE_BACK);
    p.y = info.box.min.y;
    const box = new THREE.Box3(p.clone().sub(half), p.clone().add(half).setY(p.y + fig.size.y));
    return { pos: [p.x, p.y, p.z] as [number, number, number], yaw, box };
  }, [info, fig]);
  const frame = useMemo(() => {
    if (!info) return null;
    const b = info.box.clone();
    if (figPlace && showFig) b.union(figPlace.box);
    return b;
  }, [info, figPlace, showFig]);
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
    <div ref={boxRef} className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl" style={{ background: look.bg }} onDoubleClick={() => setReset((n) => n + 1)}>
      {/* [2026-12-06, website] embedded in a long page (pipe configurator): a lighter GPU budget, or the browser runs out of
          GPU memory and leaves parts of the page unpainted: at most 1.5x the CSS pixels, no multisampling on the canvas
          itself (the GTAO composer's render target has its own), a 2048 shadow map. About 60% less GPU memory. */}
      <Canvas
        frameloop={!onScreen ? "never" : embedded ? "demand" : "always"}
        resize={{ scroll: false }}
        shadows="soft"
        camera={{ position: [1600, 1100, 2400], fov: 32, near: 1, far: 100000 }}
        dpr={embedded ? [1, 1.5] : [1, 2]}
        gl={{ alpha: true, antialias: !embedded }}
      >
        <ToneMapping look={look} />
        <Effects look={look} />
        <Suspense fallback={null}>
          <Environment files="/configurator/studio.hdr" environmentIntensity={look.env} />
          {build ? (
            <BuiltOrgan build={build} look={look} onInfo={setInfo} onlyNodes={onlyNodes} />
          ) : url ? (
            <Organ url={url} look={look} onInfo={setInfo} onlyNodes={onlyNodes} />
          ) : null}
          {info && frame && <Lights info={info} frame={frame} look={look} shadowSize={embedded ? 2048 : 4096} />}
          {info && frame && <CameraSetup info={info} frame={frame} reset={reset} />}
          {frame && <PanLimit frame={frame} />}
          {fig && figPlace && (
            <group position={figPlace.pos} rotation-y={figPlace.yaw} visible={showFig}>
              <primitive object={fig.object} />
            </group>
          )}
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
        <OrbitControls
          makeDefault
          enablePan
          screenSpacePanning
          panSpeed={0.8}
          enableDamping
          dampingFactor={0.08}
          maxPolarAngle={Math.PI / 2 - 0.03}
          {...(embedded ? { touches: EMBEDDED_TOUCHES } : {})}
        />
        <WheelZoom reset={reset} modifierOnly={embedded} />
        {embedded && <RenderOnChange deps={[info, frame, reset, look, onlyNodes, showFig, onScreen]} />}
        {embedded && <TouchScroll />}
        {onCapture && <Capture register={onCapture} />}
      </Canvas>
      {info && fig && showFigure === undefined && (
        <button
          type="button"
          onClick={() => setShowFig((v) => !v)}
          onDoubleClick={(e) => e.stopPropagation()}
          className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/35 px-3 py-1 text-xs text-white/85 backdrop-blur-sm hover:bg-black/50"
          aria-pressed={showFig}
          title="A person next to the chest, to show the real size"
        >
          <span className={showFig ? "inline-block h-2.5 w-2.5 rounded-full bg-amber-300" : "inline-block h-2.5 w-2.5 rounded-full border border-white/70"} />
          Person for scale ({(fig.size.y / 1000).toFixed(2)} m)
        </button>
      )}
      {!info && <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-neutral-800">Loading the 3D model…</div>}
      <div className="pointer-events-none absolute bottom-3 right-4 text-xs text-white/60">drag to rotate · right-drag to pan · scroll to zoom · double-click to reset</div>
    </div>
  );
}
