"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import clsx from "clsx";
import {
  AnimatePresence,
  animate,
  motion,
  useReducedMotion,
} from "framer-motion";
import {
  Archive,
  BookmarkSimple,
  PersonSimple,
  Cube,
  FilePdf,
  Info,
  Palette,
  Printer,
  Receipt,
  Stack,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { DesignsIsland } from "./DesignsIsland";
import { PlacementPanel } from "@/modules/configurator/ui/PlacementPanel";
import { PhotoViewer } from "@/modules/configurator/ui/PhotoViewer";
import {
  ChestPanel,
  FinishPanel,
  QuotePanel,
  RanksPanel,
  focusRing,
} from "./panels";
import { money, useConfigurator, type Configurator } from "./useConfigurator";

/**
 * The smARTvalve chest configurator (website UI): a full-width stage inside the site, the 3D in the centre on the page
 * background, and the controls as islands around it in the site's own style (page tokens, surface islands):
 * the title top left, the standard setups top right, the choices in a panel on the right, the view tools bottom left
 * and the summary with the price and the question button bottom centre. On a phone the islands stack under the 3D.
 * The engine, the 3D viewer and the placement panel are Tony's module (src/modules/configurator).
 */

const StudioViewer = dynamic(() => import("./StudioViewer"), {
  ssr: false,
  loading: () => <StageMessage text="Loading the 3D view" />,
});

type Tab = "ranks" | "chest" | "finish" | "quote";
const TABS: { id: Tab; label: string; Icon: typeof Stack }[] = [
  { id: "ranks", label: "Ranks", Icon: Stack },
  { id: "chest", label: "Chest", Icon: Cube },
  { id: "finish", label: "Finish", Icon: Palette },
  { id: "quote", label: "Estimate", Icon: Receipt },
];

/** A soft pool of light on the page background, in the page's own colours: the chest stands on the page, not in a box. */
const STAGE_LIGHT =
  "radial-gradient(ellipse 50% 55% at 50% 58%, color-mix(in srgb, var(--page-ink) 7%, var(--page-bg)) 0%, var(--page-bg) 72%)";
const EASE = [0.16, 1, 0.3, 1] as const;

/** An island: the site's surface colour, a hairline in the line colour, lifted off the stage. */
const island =
  "rounded-3xl border border-line bg-surface/85 shadow-[0_18px_50px_rgb(0_0_0/0.12)] backdrop-blur-xl";
/** A dock button: icon above a short label. */
const dockButton = clsx(
  "flex min-h-14 w-[4.5rem] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-1 text-xs font-medium text-ink transition-colors hover:bg-page disabled:cursor-not-allowed disabled:opacity-40",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
);

function StageMessage({ text }: { text: string }) {
  return (
    <div className="absolute inset-0 grid place-items-center">
      <div className="flex flex-col items-center gap-4">
        <div className="h-28 w-44 animate-pulse rounded-2xl bg-ink/5 motion-reduce:animate-none" />
        <p className="text-sm text-ink-muted">{text}</p>
      </div>
    </div>
  );
}

/** The price counts to its new value, so a change visibly does something. */
function Price({
  value,
  currency,
  className,
}: {
  value: number;
  currency: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce || shown.current === value) {
      shown.current = value;
      el.textContent = money(value, currency);
      return;
    }
    const controls = animate(shown.current, value, {
      duration: 0.6,
      ease: EASE,
      onUpdate: (v) => {
        shown.current = v;
        el.textContent = money(Math.round(v), currency);
      },
    });
    return () => controls.stop();
  }, [value, currency, reduce]);
  return (
    <span ref={ref} className={className}>
      {money(value, currency)}
    </span>
  );
}

/** Fades in a little after the stage, from the side it sits on. */
function Island({
  children,
  className,
  from,
  delay = 0.15,
  as = "div",
  label,
}: {
  children: ReactNode;
  className?: string;
  from: { x?: number; y?: number };
  delay?: number;
  as?: "div" | "aside" | "section";
  label?: string;
}) {
  const reduce = useReducedMotion();
  const Comp =
    as === "aside"
      ? motion.aside
      : as === "section"
        ? motion.section
        : motion.div;
  return (
    <Comp
      aria-label={label}
      className={className}
      {...(reduce
        ? {}
        : {
            initial: { opacity: 0, ...from },
            animate: { opacity: 1, x: 0, y: 0 },
            transition: { duration: 0.6, delay, ease: EASE },
          })}
    >
      {children}
    </Comp>
  );
}

function Setups({ c }: { c: Configurator }) {
  const setups = c.catalog?.setups ?? [];
  if (setups.length === 0) return null;
  const pill = (on: boolean) =>
    clsx(
      "min-h-10 shrink-0 cursor-pointer rounded-full px-4 text-sm whitespace-nowrap transition-colors",
      on
        ? "bg-ink font-semibold text-page"
        : "text-ink-muted hover:bg-page hover:text-ink",
      focusRing,
    );
  return (
    <div
      role="radiogroup"
      aria-label="Start from a standard setup"
      className="flex min-w-0 gap-1 overflow-x-auto p-1 [scrollbar-width:none]"
    >
      {setups.map((s) => (
        <button
          key={s.id}
          type="button"
          role="radio"
          aria-checked={c.startFrom === s.id}
          title={s.description}
          onClick={() => c.loadSetup(s)}
          className={pill(c.startFrom === s.id)}
        >
          {s.name}
        </button>
      ))}
      <button
        type="button"
        role="radio"
        aria-checked={c.startFrom === "blank"}
        onClick={c.startBlank}
        className={pill(c.startFrom === "blank")}
      >
        Blank chest
      </button>
    </div>
  );
}

export function ConfiguratorStudio({
  eyebrow,
  title,
  headingAs = "h2",
}: {
  eyebrow?: string;
  title?: string;
  headingAs?: "h1" | "h2";
}) {
  const c = useConfigurator();
  const reduce = useReducedMotion();
  const [tab, setTab] = useState<Tab>("ranks");
  const [showDesigns, setShowDesigns] = useState(false);
  const [showPerson, setShowPerson] = useState(true);
  const panelRef = useRef<HTMLDivElement>(null);
  const { catalog, build, result, view, busy, error, ranks, placing } = c;
  const showPhoto = !!(result?.photoUrl && view === "photo");
  const setup = catalog?.setups?.find((s) => s.id === c.startFrom);
  const configName = c.designName ?? (setup ? setup.name : "Your own chest");
  const LID_NEXT = { closed: "back", back: "open", open: "closed" } as const;
  const LID_LABEL = {
    closed: "Lid on",
    back: "Half lid",
    open: "Lid off",
  } as const;
  const Heading = headingAs;

  function openTab(t: Tab) {
    setTab(t);
    panelRef.current?.scrollTo({ top: 0 });
    // on a phone the panel is below the 3D: bring it into view
    if (window.matchMedia("(max-width: 1023px)").matches)
      panelRef.current?.closest("aside")?.scrollIntoView({
        behavior: reduce ? "auto" : "smooth",
        block: "start",
      });
  }

  if (c.catalogError) {
    return (
      <div className="mx-auto flex max-w-xl gap-3 px-6 py-24 text-ink-muted">
        <WarningCircle size={24} className="shrink-0 text-ink" aria-hidden />
        <p>
          {c.catalogError} Please try again later, or ask us directly at{" "}
          <a href="mailto:info@decap.be" className="text-ink underline">
            info@decap.be
          </a>
          .
        </p>
      </div>
    );
  }

  return (
    <div
      className="relative flex flex-col gap-4 px-4 pb-6 sm:px-6 lg:block lg:h-[calc(100dvh-6rem)] lg:min-h-[680px] lg:p-0"
      style={{ background: STAGE_LIGHT }}
    >
      {/* the stage: the 3D in the centre, over the full width */}
      <div className="relative order-3 h-[58dvh] min-h-[340px] lg:absolute lg:inset-0 lg:h-auto">
        {!catalog ? (
          <StageMessage text="Loading the configurator" />
        ) : build ? (
          showPhoto ? (
            <div className="absolute inset-0 grid place-items-center p-6 lg:px-[420px] lg:py-24">
              <div className="w-full max-w-4xl overflow-hidden rounded-3xl">
                <PhotoViewer
                  key={result!.photoUrl}
                  photoUrl={result!.photoUrl!}
                />
              </div>
            </div>
          ) : (
            <div
              className="absolute inset-0 lg:top-24 lg:bottom-28 [&>div]:aspect-auto [&>div]:h-full [&>div]:rounded-none [&>div>div:last-child]:hidden"
              // The stage sits in a page with sections below: a plain scroll wheel scrolls the page. Zoom with
              // Ctrl/Cmd + wheel; a trackpad pinch arrives as Ctrl + wheel, so pinching zooms as before.
              onWheelCapture={(e) => {
                if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
              }}
            >
              <StudioViewer
                build={build}
                labels={c.labels}
                onlyNodes={c.onlyNodes}
                onCapture={c.onCapture}
                showFigure={showPerson}
              />
            </div>
          )
        ) : ranks.length === 0 ? (
          <div className="absolute inset-0 grid place-items-center px-6 text-center">
            <div className="max-w-sm">
              <p className="text-xl font-semibold text-ink">
                Your chest is empty
              </p>
              <p className="mt-2 text-sm text-ink-muted">
                Pick a standard setup, or add the ranks you want one by one.
              </p>
              <button
                type="button"
                onClick={() => openTab("ranks")}
                className={clsx(
                  "mt-6 inline-flex min-h-11 cursor-pointer items-center rounded-full bg-ink px-6 text-sm font-semibold text-page transition hover:opacity-90",
                  focusRing,
                )}
              >
                Add a rank
              </button>
            </div>
          </div>
        ) : (
          <StageMessage text="Building your chest" />
        )}

        {build && !showPhoto && (
          <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-xs text-ink-muted lg:right-[412px] lg:bottom-32">
            Drag to turn, pinch or Ctrl + scroll to zoom, double-click to reset
          </p>
        )}

        <div
          aria-live="polite"
          className="pointer-events-none absolute inset-x-0 top-14 flex justify-center px-4 lg:top-28"
        >
          <AnimatePresence>
            {busy && build && (
              <motion.span
                key="busy"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={clsx("px-4 py-2 text-sm text-ink", island)}
              >
                Updating your chest
              </motion.span>
            )}
            {!busy && !error && c.notice && (
              <motion.span
                key="notice"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={clsx(
                  "pointer-events-auto flex items-center gap-2 py-1 pr-1 pl-4 text-sm text-ink",
                  island,
                )}
              >
                <Info size={18} aria-hidden />
                {c.notice}
                <button
                  type="button"
                  onClick={() => c.setNotice("")}
                  aria-label="Close this message"
                  className={clsx(
                    "grid size-9 cursor-pointer place-items-center rounded-full hover:bg-page",
                    focusRing,
                  )}
                >
                  <X size={16} aria-hidden />
                </button>
              </motion.span>
            )}
            {!busy && error && (
              <motion.span
                key="error"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={clsx(
                  "flex items-center gap-2 px-4 py-2 text-sm text-ink",
                  island,
                )}
              >
                <WarningCircle size={18} aria-hidden />
                {error}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* title, top left: text on the stage, no island (left out when a title slice above the stage has it) */}
      {(eyebrow || title) && (
        <div className="order-1 pt-2 lg:pointer-events-none lg:absolute lg:top-8 lg:left-8 lg:pt-0">
          {eyebrow && (
            <p className="text-sm font-semibold text-ink-muted">{eyebrow}</p>
          )}
          {title && (
            <Heading className="site-heading mt-1 text-3xl text-ink sm:text-4xl">
              {title}
            </Heading>
          )}
        </div>
      )}

      {/* standard setups, top right */}
      {catalog && (
        <Island
          from={{ y: -10 }}
          delay={0.1}
          className={clsx(
            "order-2 min-w-0 self-start lg:absolute lg:top-8",
            title
              ? "lg:right-8 lg:max-w-[calc(100%-28rem)]"
              : "lg:left-1/2 lg:max-w-[calc(100%-4rem)] lg:-translate-x-1/2",
            island,
          )}
        >
          <Setups c={c} />
        </Island>
      )}

      {/* tools: a dock on the left edge (a row under the 3D on a phone) */}
      {build && (
        <Island
          from={{ x: -10 }}
          delay={0.25}
          label="Tools"
          className={clsx(
            "order-4 flex items-center justify-center gap-1 self-center p-1 lg:absolute lg:top-1/2 lg:left-8 lg:-translate-y-1/2 lg:flex-col",
            island,
          )}
        >
          {result?.photoUrl &&
            (["3d", "photo"] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => c.setView(v)}
                className={clsx(
                  dockButton,
                  view === v && "bg-ink text-page hover:bg-ink",
                )}
              >
                <Cube size={20} aria-hidden />
                {v === "3d" ? "3D" : "Photo"}
              </button>
            ))}
          <button
            type="button"
            aria-expanded={showDesigns}
            onClick={() => setShowDesigns((v) => !v)}
            className={clsx(
              dockButton,
              showDesigns && "bg-ink text-page hover:bg-ink",
            )}
            title="Save this design to continue later, or open a saved one"
          >
            <BookmarkSimple
              size={20}
              weight={showDesigns ? "fill" : "regular"}
              aria-hidden
            />
            Designs
          </button>
          {c.options.lid && !showPhoto && (
            <button
              type="button"
              onClick={() => c.setLidView(LID_NEXT[c.lidView])}
              className={dockButton}
              title="Put the transport lid on, half on (back part) or off"
              aria-label={`Transport lid: ${LID_LABEL[c.lidView].toLowerCase()}. Change`}
            >
              <Archive
                size={20}
                weight={c.lidView === "open" ? "regular" : "fill"}
                aria-hidden
              />
              {LID_LABEL[c.lidView]}
            </button>
          )}
          {!showPhoto && (
            <button
              type="button"
              aria-pressed={showPerson}
              onClick={() => setShowPerson((v) => !v)}
              className={dockButton}
              title="A person of 1.78 m next to the chest, to show the real size"
              aria-label={
                showPerson
                  ? "Hide the person for scale"
                  : "Show the person for scale"
              }
            >
              <PersonSimple
                size={20}
                weight={showPerson ? "fill" : "regular"}
                aria-hidden
              />
              {showPerson ? "Person" : "No person"}
            </button>
          )}
          {!showPhoto && (
            <>
              <button
                type="button"
                onClick={c.printImage}
                disabled={c.printBusy}
                className={dockButton}
                title="Print your configuration sheet"
              >
                <Printer size={20} aria-hidden />
                Print
              </button>
              <button
                type="button"
                onClick={c.exportPdf}
                disabled={c.pdfBusy}
                className={dockButton}
                title="Save your configuration sheet as a PDF"
              >
                <FilePdf size={20} aria-hidden />
                {c.pdfBusy ? "Saving" : "PDF"}
              </button>
            </>
          )}
        </Island>
      )}

      {/* My designs: an island next to the dock */}
      <AnimatePresence>
        {showDesigns && (
          <motion.div
            key="designs"
            initial={reduce ? false : { opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? undefined : { opacity: 0, x: -10 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="order-4 lg:absolute lg:top-1/2 lg:left-32 lg:z-20 lg:w-[380px] lg:-translate-y-1/2"
          >
            <DesignsIsland
              c={c}
              onClose={() => setShowDesigns(false)}
              className={clsx(
                "max-h-[70dvh] overflow-y-auto lg:max-h-[min(560px,70dvh)]",
                island,
              )}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* summary, bottom centre: what you configured, what it costs, the next step */}
      {result && (
        <div className="order-4 lg:pointer-events-none lg:absolute lg:right-[436px] lg:bottom-8 lg:left-32 lg:flex lg:justify-center">
          <Island
            from={{ y: 12 }}
            delay={0.3}
            as="section"
            label="Summary"
            className={clsx(
              "flex flex-wrap items-center gap-x-6 gap-y-3 py-3 pr-3 pl-6 lg:pointer-events-auto xl:flex-nowrap",
              island,
            )}
          >
            <div className="min-w-0">
              <p className="truncate font-semibold text-ink">{configName}</p>
              <p className="text-sm whitespace-nowrap text-ink-muted">
                {result.placement.chest.x} x {result.placement.chest.y} mm,{" "}
                {result.placement.pipes} pipes
              </p>
            </div>
            <div className="ml-auto text-right lg:ml-0">
              <Price
                value={result.quote.totalExcl}
                currency={result.quote.currency}
                className={clsx(
                  "block text-xl font-semibold whitespace-nowrap text-ink transition-opacity",
                  busy && "opacity-60",
                )}
              />
              <p className="text-sm whitespace-nowrap text-ink-muted">
                estimate excl. VAT
              </p>
            </div>
            <button
              type="button"
              onClick={() => openTab("quote")}
              disabled={!result.ok}
              className={clsx(
                "inline-flex min-h-12 w-full shrink-0 cursor-pointer items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold whitespace-nowrap text-page transition hover:opacity-90 active:scale-[0.98] disabled:opacity-40 sm:w-auto",
                focusRing,
              )}
            >
              Ask about this chest
            </button>
          </Island>
        </div>
      )}

      {/* placing a rank: the row panel as an island above the summary */}
      {result && placing !== null && result.ranks?.[placing] && (
        <div
          className={clsx(
            "order-5 max-h-[60dvh] overflow-y-auto lg:absolute lg:right-[436px] lg:bottom-32 lg:left-8 lg:z-10 lg:max-h-[42%]",
            island,
            "[&>section]:rounded-none [&>section]:border-0 [&>section]:bg-transparent",
          )}
        >
          <PlacementPanel
            rank={result.ranks[placing]}
            rows={c.placingRows}
            showNumbers={c.showNumbers}
            onToggleNumbers={c.setShowNumbers}
            onlyThisRank={c.onlyRank}
            onToggleOnly={c.setOnlyRank}
            onChange={(rows) => c.changeRows(placing, rows)}
            onClose={() => c.setPlacing(null)}
            busy={busy}
            info={result.warnings
              .filter((w) => w.startsWith(result.ranks[placing].name))
              .join(" ")}
          />
        </div>
      )}

      {/* the choices, right */}
      {catalog && (
        <Island
          as="aside"
          label="Your choices"
          from={{ x: 16 }}
          delay={0.2}
          className={clsx(
            "order-6 flex min-h-0 flex-col lg:absolute lg:top-28 lg:right-8 lg:bottom-8 lg:w-[380px]",
            island,
          )}
        >
          <div
            role="tablist"
            aria-label="Choices"
            className="m-2 grid grid-cols-4 gap-1 rounded-2xl bg-page/60 p-1"
          >
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                id={`cfg-tab-${id}`}
                type="button"
                role="tab"
                aria-selected={tab === id}
                aria-controls="cfg-panel"
                onClick={() => openTab(id)}
                className={clsx(
                  "relative flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl text-xs font-medium transition-colors",
                  tab === id ? "text-page" : "text-ink-muted hover:text-ink",
                  focusRing,
                )}
              >
                {tab === id && (
                  <motion.span
                    layoutId="cfg-tab"
                    className="absolute inset-0 rounded-xl bg-ink"
                    transition={
                      reduce
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 36 }
                    }
                  />
                )}
                <Icon
                  size={20}
                  weight={tab === id ? "fill" : "regular"}
                  aria-hidden
                  className="relative"
                />
                <span className="relative">{label}</span>
              </button>
            ))}
          </div>
          <div
            ref={panelRef}
            id="cfg-panel"
            role="tabpanel"
            aria-labelledby={`cfg-tab-${tab}`}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={tab}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EASE }}
              >
                {tab === "ranks" && <RanksPanel c={c} />}
                {tab === "chest" && <ChestPanel c={c} />}
                {tab === "finish" && <FinishPanel c={c} />}
                {tab === "quote" && <QuotePanel c={c} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </Island>
      )}
    </div>
  );
}
