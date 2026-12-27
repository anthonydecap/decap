"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { motion, MotionConfig } from "framer-motion";
import { usePathname } from "next/navigation";
import { Footer } from "./Footer";

interface MotionLayoutProps {
  children: React.ReactNode;
  settings?: any;
}

/**
 * The rounded page sheet. Its background is the header colour (--chrome-bg: the page style, or
 * the first section when that is dark or tinted), so the strip behind the header always matches
 * what is directly under it. The footer brings its own page-coloured background.
 */
export function MotionLayout({ children, settings }: MotionLayoutProps) {
  const pathname = usePathname();

  return (
    // reducedMotion="user": layout animations are skipped when the visitor asks for less motion.
    <MotionConfig reducedMotion="user">
      <motion.div
        layout
        key={pathname}
        style={{ borderTopLeftRadius: 40, borderTopRightRadius: 40 }}
        // overflow-clip, not -hidden: clips the rounded corners without breaking position: sticky.
        className="relative flex flex-auto overflow-clip bg-chrome pt-14"
      >
        <motion.div layout className="relative isolate flex w-full flex-col pt-9">
          {/* Target of the header's skip link: focusable from script only, so no focus ring. */}
          <main id="main" tabIndex={-1} className="w-full flex-auto outline-none">
            {children}
          </main>
          <Footer settings={settings} />
        </motion.div>
      </motion.div>
    </MotionConfig>
  );
}
