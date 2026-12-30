'use client'

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import clsx from 'clsx'
import { motion, MotionConfig, useReducedMotion } from 'framer-motion'
import { PrismicNextImage } from '@prismicio/next'
import { ImageField, isFilled } from '@prismicio/client'
import { prismicLinkHref, toTranslatedPath, type LinkLike } from '@/lib/prismic-link'
import { Container } from './Container'
import { Logo, Logomark } from './Logo'
import { Offices } from './Offices'
import { LanguageSwitcher } from './LanguageSwitcher'
import { pathForHome } from '@/lib/locale-path'
import type { UrlLocale } from '@/i18n'
import { CONTACT_LABEL, defaultNavigation, hiddenFromMenus } from '@/lib/site-nav'
import { useUiCopy } from '@/lib/ui-copy'

// Layout effects do not run on the server; useEffect there avoids React's warning.
const useIsomorphicLayoutEffect =
  typeof window === 'undefined' ? useEffect : useLayoutEffect

const HeaderContext = createContext<{
  logoHovered: boolean
  setLogoHovered: React.Dispatch<React.SetStateAction<boolean>>
} | null>(null)

function XIcon(props: React.ComponentPropsWithoutRef<'svg'>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="m5.636 4.223 14.142 14.142-1.414 1.414L4.222 5.637z" />
      <path d="M4.222 18.363 18.364 4.22l1.414 1.414L5.636 19.777z" />
    </svg>
  )
}

function MenuIcon(props: React.ComponentPropsWithoutRef<'svg'>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path d="M2 6h20v2H2zM2 16h20v2H2z" />
    </svg>
  )
}

function HeaderContent({
  panelId,
  icon: Icon,
  expanded,
  onToggle,
  toggleRef,
  invert = false,
  settings,
  urlLang,
}: {
  panelId: string
  icon: React.ComponentType<{ className?: string }>
  expanded: boolean
  onToggle: () => void
  toggleRef: React.RefObject<HTMLButtonElement | null>
  invert?: boolean
  settings?: Settings
  urlLang: UrlLocale
}) {
  const { logoHovered, setLogoHovered } = useContext(HeaderContext)!
  const a11y = useUiCopy().a11y

  const contactButtonText = settings?.data?.contact_button_text || CONTACT_LABEL[urlLang]
  const contactButtonUrl = prismicLinkHref(
    settings?.data?.contact_button_link,
    '/contact',
    urlLang,
  )
  const logo = settings?.data?.logo

  return (
    <Container>
      <div className={clsx('flex items-center justify-between', !invert && 'text-chrome-ink')}>
        <Link
          href={pathForHome(urlLang)}
          aria-label={a11y.home}
          // Landing spot for the home hero logo (src/slices/siteHero/LogoDock.tsx), which hides it
          // until docked. Not on the open menu's own logo: that one is always visible.
          data-site-logo={invert ? undefined : ''}
          onMouseEnter={() => setLogoHovered(true)}
          onMouseLeave={() => setLogoHovered(false)}
        >
          {logo && isFilled.image(logo) ? (
            <PrismicNextImage
              field={logo}
              className={clsx('h-8 w-auto', invert && 'brightness-0 invert')}
              fallbackAlt=""
            />
          ) : (
            <>
              <Logomark
                className="h-7 sm:hidden"
                invert={invert}
                filled={logoHovered}
              />
              <Logo
                className="hidden h-6 sm:block"
                invert={invert}
                filled={logoHovered}
              />
            </>
          )}
        </Link>
        <div className="flex items-center gap-x-4 sm:gap-x-6">
          <LanguageSwitcher invert={invert} />
          <Link
            href={contactButtonUrl}
            className={clsx(
              'inline-flex rounded-full px-4 py-1.5 text-sm font-semibold transition',
              invert
                ? 'bg-white text-neutral-950 hover:bg-neutral-200'
                : 'bg-chrome-ink text-chrome hover:opacity-85',
            )}
          >
            <span className="relative top-px">{contactButtonText}</span>
          </Link>
          <button
            ref={toggleRef}
            type="button"
            onClick={onToggle}
            aria-expanded={expanded ? 'true' : 'false'}
            aria-controls={panelId}
            className={clsx(
              'group -m-2.5 rounded-full p-2.5 transition',
              invert ? 'hover:bg-white/10' : 'hover:bg-chrome-ink/10',
            )}
            aria-label={a11y.toggleNav}
          >
            <Icon
              className={clsx(
                'h-6 w-6',
                invert
                  ? 'fill-white group-hover:fill-neutral-200'
                  : 'fill-chrome-ink group-hover:opacity-70',
              )}
            />
          </button>
        </div>
      </div>
    </Container>
  )
}

function NavigationRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="even:mt-px sm:bg-menu">
      <Container>
        <div className="grid grid-cols-1 sm:grid-cols-2">{children}</div>
      </Container>
    </div>
  )
}

function NavigationItem({
  href,
  children,
}: {
  href: string
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      className="group relative isolate -mx-6 bg-menu px-6 py-10 even:mt-px sm:mx-0 sm:px-0 sm:py-16 sm:odd:pr-16 sm:even:mt-0 sm:even:border-l sm:even:border-menu-line sm:even:pl-16"
    >
      <div className="flex">
        <div className="self-center">
          <div className="flex items-center">
            <span className="text-white hover:text-neutral-200 transition">
              {children}
            </span>
          </div>
        </div>
      </div>
      <span className="absolute inset-y-0 -z-10 w-screen bg-menu-hover opacity-0 transition group-odd:right-0 group-even:left-0 group-hover:opacity-100" />
    </Link>
  )
}

function Navigation({
  items,
  urlLang,
  untranslated,
}: {
  items: Array<{ label: string; link: LinkLike }>
  urlLang: UrlLocale
  untranslated?: string[]
}) {
  const a11y = useUiCopy().a11y
  // Organize items into rows of 2
  const rows = []
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2))
  }

  return (
    <nav aria-label={a11y.mainNav} className="mt-px font-display text-5xl font-medium tracking-tight text-white">
      {rows.map((row, rowIndex) => (
        <NavigationRow key={rowIndex}>
          {row.map((item, itemIndex) => (
            <NavigationItem
              key={itemIndex}
              href={toTranslatedPath(prismicLinkHref(item.link, '#', urlLang), untranslated)}
            >
              {item.label}
            </NavigationItem>
          ))}
        </NavigationRow>
      ))}
    </nav>
  )
}

export interface Settings {
  /** Page uids without a translation in this language: linked to English directly. */
  untranslated?: string[]
  data?: {
    navigation?: Array<{ label: string; link: LinkLike }>
    contact_button_text?: string
    contact_button_link?: LinkLike
    logo?: ImageField
    site_name?: string
  }
}

function HeaderInner({
  settings,
  urlLang,
}: {
  settings?: Settings
  urlLang: UrlLocale
}) {
  const panelId = useId()
  const [expanded, setExpanded] = useState(false)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const openRef = useRef<React.ElementRef<'button'>>(null)
  const closeRef = useRef<React.ElementRef<'button'>>(null)
  const navRef = useRef<React.ElementRef<'div'>>(null)
  /** Where the page was scrolled when the menu opened; null when there is nothing to restore. */
  const scrollBeforeMenu = useRef<number | null>(null)
  const shouldReduceMotion = useReducedMotion()

  const copy = useUiCopy()
  const ui = copy.menu
  const navigationItems = (
    settings?.data?.navigation?.length ? settings.data.navigation : defaultNavigation(urlLang)
  ).filter((item) => !hiddenFromMenus(prismicLinkHref(item.link, '#', urlLang)))

  // The panel unfolds at the very top of the page. When the page is scrolled (even a little, or
  // with the header pinned on the home hero) the browser's scroll anchoring keeps the content in
  // place and the menu opens above the window. So: to the top on open, back to the old spot on
  // close, with scroll anchoring off until the closed page has been laid out.
  useIsomorphicLayoutEffect(() => {
    const root = document.documentElement
    if (expanded) {
      root.style.setProperty('overflow-anchor', 'none')
      scrollBeforeMenu.current = window.scrollY
      window.scrollTo({ top: 0, behavior: 'instant' })
      return
    }
    if (scrollBeforeMenu.current !== null) {
      window.scrollTo({ top: scrollBeforeMenu.current, behavior: 'instant' })
      scrollBeforeMenu.current = null
    }
    // Also runs on mount: a menu link to another page remounts the header without closing it.
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => root.style.removeProperty('overflow-anchor'))
    })
    return () => cancelAnimationFrame(raf)
  }, [expanded])

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (
        event.target instanceof Element &&
        event.target.closest('a')?.href === window.location.href
      ) {
        // A link to the page we are on: stay at the top instead of going back down.
        scrollBeforeMenu.current = null
        setIsTransitioning(false)
        setExpanded(false)
      }
    }

    window.addEventListener('click', onClick)

    return () => {
      window.removeEventListener('click', onClick)
    }
  }, [])

  // Escape closes the open menu and returns focus to the menu button.
  useEffect(() => {
    if (!expanded) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setIsTransitioning(true)
      setExpanded(false)
      window.setTimeout(() => openRef.current?.focus({ preventScroll: true }))
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [expanded])

  return (
    <MotionConfig
      transition={
        shouldReduceMotion || !isTransitioning ? { duration: 0 } : undefined
      }
    >
      <a
        href="#main"
        onClick={() => document.getElementById('main')?.focus({ preventScroll: true })}
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded-full focus:bg-neutral-950 focus:px-5 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg focus:outline-2 focus:outline-offset-2 focus:outline-white"
      >
        {copy.a11y.skipToContent}
      </a>
      <header>
        <div
          className="absolute top-2 right-0 left-0 z-40 pt-14"
          // --header-pin: set by the home hero (src/slices/siteHero/LogoDock.tsx) so the header
          // stays put while the hero is pinned and its logo docks; 0 everywhere else.
          style={{ translate: '0 var(--header-pin, 0px)' }}
          aria-hidden={expanded ? 'true' : undefined}
          inert={expanded ? true : undefined}
        >
          <HeaderContent
            panelId={panelId}
            icon={MenuIcon}
            toggleRef={openRef}
            expanded={expanded}
            settings={settings}
            urlLang={urlLang}
            onToggle={() => {
              setIsTransitioning(true)
              setExpanded((expanded) => !expanded)
              window.setTimeout(() =>
                closeRef.current?.focus({ preventScroll: true }),
              )
            }}
          />
        </div>

        {/* Collapsed: 0.5rem-tall strip — bg must match page (white on home) so it blends with html/corners */}
        <motion.div
          layout
          id={panelId}
          style={{ height: expanded ? 'auto' : '0.5rem' }}
          className={clsx(
            'relative z-50 overflow-hidden pt-2',
            expanded ? 'bg-menu' : 'bg-neutral-950',
          )}
          aria-hidden={expanded ? undefined : 'true'}
          inert={expanded ? undefined : true}
        >
          <motion.div layout className="bg-menu-line">
            <div ref={navRef} className="bg-menu pt-14 pb-16">
              <HeaderContent
                invert
                panelId={panelId}
                icon={XIcon}
                toggleRef={closeRef}
                expanded={expanded}
                settings={settings}
                urlLang={urlLang}
                onToggle={() => {
                  setIsTransitioning(true)
                  setExpanded((expanded) => !expanded)
                  window.setTimeout(() =>
                    openRef.current?.focus({ preventScroll: true }),
                  )
                }}
              />
            </div>
            <Navigation items={navigationItems} urlLang={urlLang} untranslated={settings?.untranslated} />
            <div className="relative bg-menu before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-menu-line">
              <Container>
                <div className="grid grid-cols-1 gap-y-10 pt-10 pb-16 sm:grid-cols-2 sm:pt-16">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white">
                      {ui.workshop}
                    </h2>
                    <Offices
                      atelierName={ui.restoration}
                      atelierLine={ui.atelier}
                      invert
                      className="mt-6 grid grid-cols-1 gap-8 sm:grid-cols-2"
                    />
                  </div>
                  <div className="sm:border-l sm:border-transparent sm:pl-16">
                    <h2 className="font-display text-base font-semibold text-white">
                      {ui.contact}
                    </h2>
                    <p className="mt-6 text-sm text-neutral-300">
                      <a href="tel:+3214224494" className="transition hover:text-white">
                        +32{'\u00A0'}14{'\u00A0'}22{'\u00A0'}44{'\u00A0'}94
                      </a>
                      <br />
                      <a href="mailto:info@decap.be" className="transition hover:text-white">
                        info@decap.be
                      </a>
                    </p>
                  </div>
                </div>
              </Container>
            </div>
          </motion.div>
        </motion.div>
      </header>
    </MotionConfig>
  )
}

export function Header({
  settings,
  urlLang,
}: {
  settings?: Settings
  urlLang: UrlLocale
}) {
  const pathname = usePathname()
  const [logoHovered, setLogoHovered] = useState(false)

  return (
    <HeaderContext.Provider value={{ logoHovered, setLogoHovered }}>
      <HeaderInner
        key={pathname}
        settings={settings}
        urlLang={urlLang}
      />
    </HeaderContext.Provider>
  )
} 