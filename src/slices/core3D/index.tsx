/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import React, { type FC, Suspense, useRef, useState, useEffect } from "react";
import { PrismicNextLink } from "@prismicio/next";
import {
  PrismicRichText,
  type SliceComponentProps,
  type JSXMapSerializer,
} from "@prismicio/react";
import { Canvas, useFrame, useLoader } from "@react-three/fiber";
import { OrbitControls, Environment } from "@react-three/drei";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { Container } from "@/components/Container";
import { FadeIn } from "@/components/FadeIn";
import * as THREE from "three";
import { useUiCopy } from "@/lib/ui-copy";

type OrbitControlsImpl = React.ComponentRef<typeof OrbitControls>;

const components: JSXMapSerializer = {
  hyperlink: ({ node, children }) => (
    <PrismicNextLink field={node.data}>{children}</PrismicNextLink>
  ),
  label: ({ node, children }) =>
    node.data.label === "codespan" ? (
      <code className="rounded bg-neutral-800 px-1 py-0.5 text-sm font-mono text-neutral-400">{children}</code>
    ) : null,
};

// Apple-Level Interaction Elegance
const AppleInteractionElegance = ({
  isVisible,
  hasInteracted,
}: {
  isVisible: boolean;
  hasInteracted: boolean;
}) => {
  if (!isVisible) return null;

  return (
    <div aria-hidden="true" className="absolute inset-0 pointer-events-none z-10">
      {/* Apple-style precision ring - barely visible but perfect */}
      <div className="absolute inset-4">
        <div className="w-full h-full rounded-full border border-white/8 relative">
          <div
            className="absolute inset-0 rounded-full border border-white/4 animate-pulse motion-reduce:animate-none"
            style={{ animationDuration: "8s" }}
          ></div>
        </div>
      </div>

      {/* Elegant rotation arrows - Apple-style with subtle animations */}
      <div className="absolute inset-0">
        {/* Top arrow */}
        <div className="absolute top-8 left-1/2 transform -translate-x-1/2">
          <svg
            className="w-6 h-6 text-white/30 animate-pulse motion-reduce:animate-none"
            style={{ animationDuration: "2s", animationDelay: "0s" }}
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="M12 2L12 22M12 2L6 8M12 2L18 8"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Left arrow */}
        <div className="absolute left-8 top-1/2 transform -translate-y-1/2">
          <svg
            className="w-6 h-6 text-white/30 transform rotate-90 animate-pulse motion-reduce:animate-none"
            style={{ animationDuration: "2s", animationDelay: "1s" }}
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="M12 2L12 22M12 2L6 8M12 2L18 8"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Right arrow */}
        <div className="absolute right-8 top-1/2 transform -translate-y-1/2">
          <svg
            className="w-6 h-6 text-white/30 transform -rotate-90 animate-pulse motion-reduce:animate-none"
            style={{ animationDuration: "2s", animationDelay: "2s" }}
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="M12 2L12 22M12 2L6 8M12 2L18 8"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        {/* Bottom arrow */}
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2">
          <svg
            className="w-6 h-6 text-white/30 transform rotate-180 animate-pulse motion-reduce:animate-none"
            style={{ animationDuration: "2s", animationDelay: "3s" }}
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="M12 2L12 22M12 2L6 8M12 2L18 8"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      {/* Subtle corner accent - Apple's signature detail */}
      <div className="absolute top-3 right-3">
        <div className="w-0.5 h-0.5 bg-white/20 rounded-full"></div>
      </div>
    </div>
  );
};

// 3D Model Component
const Model = ({
  modelPath,
  rotation,
  position = [0, 0, 0],
  onLoad,
  onMeshNames,
  metallicMeshes,
}: {
  modelPath: string;
  rotation: [number, number, number];
  position?: [number, number, number];
  onLoad?: () => void;
  onMeshNames?: (names: string[]) => void;
  metallicMeshes?: Set<string>;
}) => {
  const fbx = useLoader(FBXLoader, modelPath);
  const meshRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.rotation.x = rotation[0];
      meshRef.current.rotation.y = rotation[1];
      meshRef.current.rotation.z = rotation[2];
    }
  });

  // Collect mesh names and apply materials
  React.useEffect(() => {
    if (fbx) {
      const meshNames: string[] = [];

      const applyMaterials = (obj: THREE.Object3D) => {
        obj.traverse((child) => {
          if (child instanceof THREE.Mesh && child.material) {
            const meshName = child.name || "unnamed_mesh";
            meshNames.push(meshName);

            const material = child.material as THREE.Material;
            let newMaterial: THREE.MeshStandardMaterial;

            // Check if this mesh should be metallic
            const shouldBeMetallic = metallicMeshes?.has(meshName);

            if (material instanceof THREE.MeshStandardMaterial) {
              newMaterial = material.clone();
              newMaterial.metalness = shouldBeMetallic ? 0.8 : 0.0;
              newMaterial.roughness = shouldBeMetallic ? 0.2 : 0.8;
            } else if (material instanceof THREE.MeshBasicMaterial) {
              newMaterial = new THREE.MeshStandardMaterial({
                color: material.color,
                metalness: shouldBeMetallic ? 0.8 : 0.0,
                roughness: shouldBeMetallic ? 0.2 : 0.8,
                transparent: material.transparent,
                opacity: material.opacity,
              });
            } else if (material instanceof THREE.MeshLambertMaterial) {
              newMaterial = new THREE.MeshStandardMaterial({
                color: material.color,
                metalness: shouldBeMetallic ? 0.8 : 0.0,
                roughness: shouldBeMetallic ? 0.2 : 0.8,
                transparent: material.transparent,
                opacity: material.opacity,
              });
            } else {
              newMaterial = new THREE.MeshStandardMaterial({
                color: (material as any).color || 0x888888,
                metalness: shouldBeMetallic ? 0.8 : 0.0,
                roughness: shouldBeMetallic ? 0.2 : 0.8,
              });
            }

            child.material = newMaterial;
          }
        });
      };

      applyMaterials(fbx);

      // Send mesh names to parent
      if (onMeshNames) {
        onMeshNames(meshNames);
      }

      if (onLoad) {
        onLoad();
      }
    }
  }, [fbx, onLoad, onMeshNames, metallicMeshes]);

  return (
    <primitive
      ref={meshRef}
      object={fbx}
      position={position}
      scale={[0.01, 0.01, 0.01]} // Scale down FBX models as they're usually large
    />
  );
};

// Simple Error Boundary Component
class ErrorBoundary extends React.Component<
  { children: React.ReactNode; onError: () => void },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; onError: () => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

// Scene Component
const Scene = ({
  cameraPosition,
  cameraZoom,
  modelRotation,
  enableDragging,
  enableZoom,
  enableRotation,
  onLoad,
  onMeshNames,
  metallicMeshes,
  onCameraChange,
  onModelRotationChange,
  controlsRef,
}: {
  controlsRef?: React.Ref<OrbitControlsImpl>;
  cameraPosition: [number, number, number];
  cameraZoom: number;
  modelRotation: [number, number, number];
  enableDragging: boolean;
  enableZoom: boolean;
  enableRotation: boolean;
  onLoad: () => void;
  onMeshNames?: (names: string[]) => void;
  metallicMeshes?: Set<string>;
  onCameraChange?: (position: [number, number, number]) => void;
  onModelRotationChange?: (rotation: [number, number, number]) => void;
}) => {
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[10, 10, 5]} intensity={1} />
      <pointLight position={[-10, -10, -5]} intensity={0.5} />

      <Model
        modelPath="/models/OX-SA001-XX (Brass Core) v41.fbx"
        rotation={modelRotation}
        onLoad={onLoad}
        onMeshNames={onMeshNames}
        metallicMeshes={metallicMeshes}
      />

      <OrbitControls
        ref={controlsRef}
        enablePan={enableDragging}
        enableZoom={false}
        enableRotate={enableRotation}
        minDistance={1}
        maxDistance={20}
        target={[0, 0, 0]}
        onChange={(e) => {
          if (onCameraChange && e?.target?.object) {
            const pos = e.target.object.position;
            onCameraChange([pos.x, pos.y, pos.z]);
          }
        }}
      />

      <Environment preset="studio" />
    </>
  );
};

const viewerButtonClass =
  "flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur-md transition-colors duration-200 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/**
 * Component for "Core3D" Slices.
 */
const Core3D: FC<SliceComponentProps<any>> = ({ slice }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [meshNames, setMeshNames] = useState<string[]>([]);
  const [metallicMeshes, setMetallicMeshes] = useState<Set<string>>(
    new Set(["Body1"])
  );
  const [cameraPos, setCameraPos] = useState({ x: 0, y: 0, z: 5 });
  const [modelRot, setModelRot] = useState({ x: 0, y: 0, z: 0 });
  const [hasInteracted, setHasInteracted] = useState(false);
  const [hasError, setHasError] = useState(false);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const copy = useUiCopy();
  const t = copy.viewer3d;

  // Keyboard and screen reader alternative for dragging: rotate in steps of 30 degrees.
  const rotateBy = (radians: number) => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.setAzimuthalAngle(controls.getAzimuthalAngle() + radians);
    controls.update();
    setHasInteracted(true);
  };
  const resetView = () => {
    controlsRef.current?.reset();
  };

  const {
    title,
    description,
    background_type,
    background_color,
    background_image,
    camera_position_x = 0,
    camera_position_y = 0,
    camera_position_z = 5,
    camera_zoom = 1,
    model_rotation_x = 0,
    model_rotation_y = 0,
    model_rotation_z = 0,
    enable_dragging = true,
    enable_zoom = true,
    enable_rotation = true,
  } = slice.primary as any;

  // Background style
  const backgroundStyle =
    background_type === "image" && background_image?.url
      ? { backgroundImage: `url(${background_image.url})` }
      : { backgroundColor: background_color || "#1a1a1a" };

  return (
    <Container className="py-24 sm:py-32 ">
      <FadeIn
        className="-mx-6 rounded-4xl px-6 py-20 sm:mx-0 sm:py-24 md:px-12 shadow-[0_4px_16px_rgba(0,0,0,0.06),0_1px_4px_rgba(0,0,0,0.04)]"
        style={backgroundStyle}
      >
        <div className="mx-auto max-w-6xl">
          {/* Text Content */}
          <div className="mb-12 lg:mb-16">
            {title && (
              <h2 className="font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl text-center max-w-4xl mx-auto">
                {title}
              </h2>
            )}
            {description && (
              <div className="mt-6 text-lg text-neutral-300 leading-relaxed text-center max-w-3xl mx-auto">
                <PrismicRichText field={description} components={components} />
              </div>
            )}
          </div>

          {/* 3D Model Viewer */}
          <div
            role="group"
            aria-label={t.group}
            className="relative h-96 w-full overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900 sm:h-[500px] lg:h-[600px] lg:rounded-3xl"
          >
            <div
              role="img"
              aria-label={title ? `${t.model}: ${title}` : t.model}
              className="absolute inset-0"
            >
            <Canvas
              camera={{
                position: [
                  camera_position_x,
                  camera_position_y,
                  camera_position_z,
                ],
                fov: 75,
                near: 0.1,
                far: 1000,
              }}
              style={{ background: "transparent" }}
              onPointerDown={() => setHasInteracted(true)}
              onWheel={() => setHasInteracted(true)}
            >
              <Suspense fallback={null}>
                <ErrorBoundary
                  onError={() => {
                    setHasError(true);
                    setIsLoading(false);
                  }}
                >
                  <Scene
                    controlsRef={controlsRef}
                    cameraPosition={[cameraPos.x, cameraPos.y, cameraPos.z]}
                    cameraZoom={camera_zoom}
                    modelRotation={[modelRot.x, modelRot.y, modelRot.z]}
                    enableDragging={enable_dragging}
                    enableZoom={enable_zoom}
                    enableRotation={enable_rotation}
                    onLoad={() => setIsLoading(false)}
                    onMeshNames={setMeshNames}
                    metallicMeshes={metallicMeshes}
                    onCameraChange={(pos) => {
                      setCameraPos({ x: pos[0], y: pos[1], z: pos[2] });
                      setHasInteracted(true);
                    }}
                    onModelRotationChange={(rot) => {
                      setModelRot({ x: rot[0], y: rot[1], z: rot[2] });
                      setHasInteracted(true);
                    }}
                  />
                </ErrorBoundary>
              </Suspense>
            </Canvas>
            </div>

            {/* Apple-Level Interaction Elegance */}
            <AppleInteractionElegance
              isVisible={!isLoading && !hasError}
              hasInteracted={hasInteracted}
            />

            {/* Loading overlay */}
            {isLoading && (
              <div
                role="status"
                className="absolute inset-0 flex items-center justify-center  text-white pointer-events-none"
              >
                <div className="text-center">
                  <div className="mb-2 text-sm">{t.loading}</div>
                  <div aria-hidden="true" className="h-1 w-32 rounded-full ">
                    <div className="h-full w-1/3 rounded-full bg-white animate-pulse motion-reduce:animate-none"></div>
                  </div>
                </div>
              </div>
            )}

            {/* Error message (rendered outside the canvas: HTML cannot live inside it) */}
            {hasError && (
              <div role="alert" className="absolute inset-0 flex items-center justify-center p-6 text-white">
                <div className="max-w-sm text-center">
                  <div aria-hidden="true" className="mb-2 text-lg">⚠️</div>
                  <p className="text-sm">{t.error}</p>
                </div>
              </div>
            )}

            {/* Rotate and reset buttons: the same view without dragging */}
            {!isLoading && !hasError && (
              <div className="absolute bottom-3 right-3 z-20 flex gap-2">
                {enable_rotation && (
                  <>
                    <button
                      type="button"
                      onClick={() => rotateBy(-Math.PI / 6)}
                      aria-label={t.rotateLeft}
                      className={viewerButtonClass}
                    >
                      <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                        <path d="M3 3v5h5" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => rotateBy(Math.PI / 6)}
                      aria-label={t.rotateRight}
                      className={viewerButtonClass}
                    >
                      <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
                        <path d="M21 3v5h-5" />
                      </svg>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={resetView}
                  aria-label={t.reset}
                  className={viewerButtonClass}
                >
                  <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
                  </svg>
                </button>
              </div>
            )}
          </div>

          {/* Apple-Style Controls Info: left drag rotates, right drag pans (zoom is off) */}
          {(enable_rotation || enable_dragging) && (
            <div className="mt-12 text-center">
              <div className="inline-flex items-center space-x-8">
                {enable_rotation && (
                  <div className="flex items-center space-x-3">
                    <div aria-hidden="true" className="w-1.5 h-1.5 bg-white/40 rounded-full"></div>
                    <span className="text-white/50 text-xs font-light tracking-[0.1em] uppercase">{t.hintRotate}</span>
                  </div>
                )}
                {enable_rotation && enable_dragging && (
                  <div aria-hidden="true" className="w-px h-3 bg-white/20"></div>
                )}
                {enable_dragging && (
                  <div className="flex items-center space-x-3">
                    <div aria-hidden="true" className="w-1.5 h-1.5 bg-white/40 rounded-full"></div>
                    <span className="text-white/50 text-xs font-light tracking-[0.1em] uppercase">{t.hintPan}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </FadeIn>
    </Container>
  );
};

export default Core3D;
