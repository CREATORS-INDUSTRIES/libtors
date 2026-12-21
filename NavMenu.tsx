import { Fragment, useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router'
import ExternalLinkIcon from './icons/ExternalLinkIcon'
import { VEIL } from './hover'
import { useTheme, type Theme } from './theme'

// Covers only what sits on the page; the featured item stays white-on-image in both themes.
const TONE: Record<Theme, Record<string, string>> = {
  dark: {
    rule: 'border-white/10',
    surface: 'bg-black',
    title: 'text-white/40',
    item: 'text-white/80 hover:text-white focus-visible:text-white',
    pill: 'border-white/40 text-white hover:border-white hover:bg-white hover:text-black focus-visible:border-white focus-visible:bg-white focus-visible:text-black',
    tab: 'focus-visible:text-white',
    tabOn: 'bg-white/10 text-white',
    tabOff: 'text-white/50 hover:bg-white/10 hover:text-white',
    toggle: 'text-white/70 hover:text-white focus-visible:text-white',
    on: 'text-white',
    off: 'text-white/50',
    muted: 'text-white/40',
    link: 'text-white/70',
  },
  light: {
    rule: 'border-black/10',
    surface: 'bg-white',
    title: 'text-black/40',
    item: 'text-black/80 hover:text-black focus-visible:text-black',
    pill: 'border-black/40 text-black hover:border-black hover:bg-black hover:text-white focus-visible:border-black focus-visible:bg-black focus-visible:text-white',
    tab: 'focus-visible:text-black',
    tabOn: 'bg-black/[0.06] text-black',
    tabOff: 'text-black hover:bg-black/[0.06]',
    toggle: 'text-black',
    on: 'text-black',
    off: 'text-black/50',
    muted: 'text-black/40',
    link: 'text-black/70',
  },
}

const useTone = () => TONE[useTheme()]

// The menu's own words; sections and items arrive already in the reader's language.
export interface NavLabels {
  all: string
  allOf: (section: string) => string
  menu: string
  close: string
}

const LABELS: NavLabels = { all: 'All', allOf: (section) => `All ${section}`, menu: 'Menu', close: 'Close' }

export interface NavItem {
  label: string
  href: string
  description?: string
  image?: string
}

export interface NavSection {
  label: string
  /** Omit when the section has no page: its tab only opens the panel. */
  href?: string
  /** Paths the section owns: a page under one keeps that section lit. */
  owns: string[]
  /** Offered in a panel under the bar; a first item with an image is also featured. */
  items?: NavItem[]
  /** Heads the items when they aren't the section's own label. */
  itemsTitle?: string
}

function useSection(sections: NavSection[]) {
  const { pathname } = useLocation()
  return sections.find(({ owns }) => owns.some((path) => pathname === path || pathname.startsWith(`${path}/`)))?.label
}

const isExternal = (href: string) => /^https?:/.test(href)
const newTab = (href: string) => (isExternal(href) ? { target: '_blank', rel: 'noreferrer' } : {})

function ItemLabel({ label, href }: Pick<NavItem, 'label' | 'href'>) {
  return (
    <>
      {label}
      {isExternal(href) && <ExternalLinkIcon width={14} height={14} className="shrink-0" nudge />}
    </>
  )
}

function ItemList({ title, items, onNavigate }: { title: string; items: NavItem[]; onNavigate: () => void }) {
  const tone = useTone()
  return (
    <>
      <p className={`dm-mono mb-5 text-sm uppercase tracking-[0.18em] ${tone.title}`}>{title}</p>
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              to={item.href}
              {...newTab(item.href)}
              onClick={onNavigate}
              className={`manrope group inline-flex items-center gap-1.5 text-lg tracking-tight transition-colors focus-visible:outline-none ${tone.item}`}
            >
              <ItemLabel {...item} />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

function FeaturedItems({ label, href, title, feature, items, onNavigate, labels }: {
  label: string
  href?: string
  title: string
  feature: NavItem
  items: NavItem[]
  onNavigate: () => void
  labels: NavLabels
}) {
  const tone = useTone()
  return (
    <div className="grid grid-cols-[3fr_2fr]">
      <Link
        to={feature.href}
        onClick={onNavigate}
        className={`group relative block aspect-[2/1] overflow-hidden border-r focus-visible:outline-none ${tone.rule}`}
      >
        <img src={feature.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <span aria-hidden className={`${VEIL} bg-black/20 duration-500 group-focus-visible:bg-transparent`} />
        <span className="absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.9),transparent_65%)]" />
        <span className="absolute inset-x-0 bottom-0 p-6 md:p-8">
          <span className="manrope block text-3xl font-semibold tracking-tight text-white">{feature.label}</span>
          {feature.description && (
            <span className="manrope mt-2 line-clamp-2 max-w-lg text-base leading-relaxed text-white/70">
              {feature.description}
            </span>
          )}
        </span>
      </Link>
      <div className="flex flex-col p-6 md:p-8">
        <ItemList title={title} items={items} onNavigate={onNavigate} />
        {href && (
          <Link
            to={href}
            onClick={onNavigate}
            aria-label={labels.allOf(label)}
            className={`dm-mono mt-auto inline-flex self-end whitespace-nowrap rounded-full border px-4 py-2 text-xs uppercase tracking-[0.2em] transition-colors focus-visible:outline-none ${tone.pill}`}
          >
            {labels.all}
          </Link>
        )}
      </div>
    </div>
  )
}

function PanelContent({ section, onNavigate, labels }: { section: NavSection; onNavigate: () => void; labels: NavLabels }) {
  const { label, href, items = [], itemsTitle = label } = section
  return items[0].image ? (
    <FeaturedItems label={label} href={href} title={itemsTitle} feature={items[0]} items={items} onNavigate={onNavigate} labels={labels} />
  ) : (
    <div className="p-6 md:p-8">
      <ItemList title={itemsTitle} items={items} onNavigate={onNavigate} />
    </div>
  )
}

// One panel and one blur for every tab. Hopping between tabs swaps what the panel holds in place;
// with a panel per tab, one faded out while the next faded in and the page flashed through both.
export default function NavMenu({ sections, labels = LABELS }: { sections: NavSection[]; labels?: NavLabels }) {
  const tone = useTone()
  const current = useSection(sections)
  const [open, setOpen] = useState<string>()
  // Outlives `open`, so the panel keeps its content while it fades out.
  const [shown, setShown] = useState<string>()
  // The blur is portaled to body, which the server render has no access to.
  const [mounted, setMounted] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const blur = useRef<HTMLDivElement>(null)

  useEffect(() => setMounted(true), [])

  // Before paint, so the blur never shows a frame cut to the previous section's height.
  useLayoutEffect(() => {
    if (open && panel.current && blur.current) blur.current.style.top = `${panel.current.getBoundingClientRect().bottom}px`
  }, [open, shown, mounted])

  const show = (section: NavSection) => {
    if (!section.items?.[0]) return setOpen(undefined)
    setOpen(section.label)
    setShown(section.label)
  }
  const close = () => setOpen(undefined)
  const section = sections.find(({ label }) => label === shown)

  const tabClass = (label: string) =>
    `dm-mono block rounded-full px-3 py-2 text-xs uppercase tracking-[0.18em] transition-colors focus-visible:outline-none ${tone.tab} ${
      current === label || open === label ? tone.tabOn : tone.tabOff
    }`

  return (
    // Not positioned: the panel sizes against the header. No gap or padding around tabs, since any
    // dead strip between them would drop the panel.
    <div
      className="hidden items-center md:flex"
      onMouseLeave={close}
      onBlur={(e) => e.currentTarget.contains(e.relatedTarget) || close()}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return
        e.currentTarget.querySelector<HTMLElement>(`[data-tab="${open}"]`)?.focus()
        close()
      }}
    >
      {sections.map((s) => {
        const expandable = Boolean(s.items?.[0])
        const props = {
          'data-tab': s.label,
          'aria-expanded': expandable ? open === s.label : undefined,
          className: tabClass(s.label),
          onMouseEnter: () => show(s),
          // Keyboard only: a click leaves focus on the tab, which would reopen it when the window refocuses.
          onFocus: (e: FocusEvent<HTMLElement>) => e.target.matches(':focus-visible') && show(s),
        }
        return s.href ? (
          <Link key={s.label} to={s.href} onClick={close} aria-current={current === s.label ? 'page' : undefined} {...props}>
            {s.label}
          </Link>
        ) : (
          <button key={s.label} type="button" onClick={() => show(s)} {...props}>
            {s.label}
          </button>
        )
      })}
      {mounted &&
        createPortal(
          // Portaled: the header's backdrop-filter makes it a backdrop root, so a blur inside it never reaches the page.
          <div
            ref={blur}
            aria-hidden
            className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 backdrop-blur-md transition-[opacity,visibility] duration-150 ${
              open ? 'visible opacity-100' : 'invisible opacity-0'
            }`}
          />,
          document.body,
        )}
      {/* The strip above keeps the hover alive on the diagonal from a centered tab to the content, across the rest of the bar. */}
      <div
        ref={panel}
        className={`absolute inset-x-0 top-[calc(100%+1px)] border-b ${tone.rule} ${tone.surface} transition-opacity duration-150 before:absolute before:inset-x-0 before:bottom-full before:h-5 ${
          open ? 'visible opacity-100' : 'invisible opacity-0'
        }`}
      >
        <div className={`mx-auto w-[calc(100%-4rem)] max-w-6xl border-x ${tone.rule}`}>
          {section && <PanelContent section={section} onNavigate={close} labels={labels} />}
        </div>
      </div>
    </div>
  )
}

// Phones get the sections in a sheet under the bar, opened from a text toggle in its
// right slot. Absolute, not fixed: the sticky, blurred header is its containing block,
// so the sheet starts at the bar's bottom whether or not the news banner sits above.
export function MobileNav({ sections, labels = LABELS }: { sections: NavSection[]; labels?: NavLabels }) {
  const tone = useTone()
  const current = useSection(sections)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-nav"
        onClick={() => setOpen((v) => !v)}
        className={`dm-mono whitespace-nowrap px-1 py-2 text-xs uppercase tracking-[0.18em] transition-colors focus-visible:outline-none ${tone.toggle}`}
      >
        {open ? labels.close : labels.menu}
      </button>
      <nav
        id="mobile-nav"
        className={`absolute inset-x-0 top-full h-[calc(100dvh-4rem)] border-t ${tone.rule} ${tone.surface} transition-opacity duration-200 ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {sections.map(({ label, href, items, itemsTitle }) => (
          <Fragment key={label}>
            {href ? (
              <Link
                to={href}
                tabIndex={open ? 0 : -1}
                onClick={() => setOpen(false)}
                aria-current={current === label ? 'page' : undefined}
                className={`dm-mono block whitespace-nowrap border-b px-6 py-5 text-sm uppercase tracking-[0.18em] ${tone.rule} ${
                  current === label ? tone.on : tone.off
                }`}
              >
                {label}
              </Link>
            ) : (
              <p className={`dm-mono whitespace-nowrap border-b px-6 py-5 text-sm uppercase tracking-[0.18em] ${tone.rule} ${tone.off}`}>
                {label}
              </p>
            )}
            {itemsTitle && (
              <p className={`dm-mono border-b py-4 pl-10 pr-6 text-xs uppercase tracking-[0.18em] ${tone.rule} ${tone.muted}`}>
                {itemsTitle}
              </p>
            )}
            {items?.map((item) => (
              <Link
                key={item.href}
                to={item.href}
                {...newTab(item.href)}
                tabIndex={open ? 0 : -1}
                onClick={() => setOpen(false)}
                className={`manrope flex items-center gap-1.5 border-b py-4 pl-10 pr-6 text-sm ${tone.rule} ${tone.link}`}
              >
                <ItemLabel {...item} />
              </Link>
            ))}
          </Fragment>
        ))}
      </nav>
    </div>
  )
}
