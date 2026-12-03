"use client";

import OrganViewer, {
  DEFAULT_LOOK,
  type NodeRange,
  type ViewerLabel,
} from "@/modules/configurator/ui/OrganViewer";
import type { OrganBuild } from "@/modules/configurator/three/organScene";

/**
 * Tony's 3D viewer with Tony's lighting, but a transparent background: the full-screen studio draws its own backdrop
 * behind the canvas. Loaded with next/dynamic (no SSR), so three.js stays out of the page bundle.
 */
const LOOK = { ...DEFAULT_LOOK, bg: "transparent" };

export default function StudioViewer(props: {
  build: OrganBuild;
  labels: ViewerLabel[];
  onlyNodes: NodeRange;
  onCapture: (fn: () => string | null) => void;
  showFigure: boolean;
}) {
  return <OrganViewer {...props} look={LOOK} />;
}
