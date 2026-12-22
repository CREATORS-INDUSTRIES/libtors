import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router'
import ChevronIcon from './icons/ChevronIcon'
import ExternalLinkIcon from './icons/ExternalLinkIcon'
import './motion.css'
import { useTheme, type Theme } from './theme'

// Covers only what sits on the page; the featured item stays white-on-image in both themes.
const TONE: Record<Theme, Record<string, string>> = {
  dark: {
    rule: 'border-white/10',
    surface: 'bg-black',
    title: 'text-white/40',
    item: 'text-white/80 hover:bg-white/10 hover:text-white focus-visible:text-white',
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
    item: 'text-black/80 hover:bg-black/[0.06] hover:text-black focus-visible:text-black',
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
  /** Further titled lists, each a column of its own beside the items. */
  groups?: { title: string; items: NavItem[] }[]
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

// Each entry rises a beat after the one above, so the list reads top to bottom as it lands.
const STAGGER_MS = 40

// play changes on every opening, so the list alone remounts and inks in again; the featured image stays decoded.
function ItemList({ title, items, onNavigate, play }: { title: string; items: NavItem[]; onNavigate: () => void; play: string }) {
  const tone = useTone()
  return (
    <>
      <p className={`font-sans mb-4 text-[14px] tracking-tight ${tone.title}`}>{title}</p>
      <ul key={play} className="flex flex-col gap-1">
        {items.map((item, i) => (
          <li key={item.href}>
            <Link
              to={item.href}
              {...newTab(item.href)}
              onClick={onNavigate}
              style={{ '--libtors-item-delay': `${i * STAGGER_MS}ms` } as CSSProperties}
              className={`libtors-item-in font-sans group -mx-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-base tracking-tight focus-visible:outline-none ${tone.item}`}
            >
              <ItemLabel {...item} />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

function FeaturedItems({ label, href, title, feature, items, groups = [], onNavigate, labels, play }: {
  label: string
  href?: string
  title: string
  feature: NavItem
  items: NavItem[]
  groups?: NavSection['groups']
  onNavigate: () => void
  labels: NavLabels
  play: string
}) {
  const tone = useTone()
  return (
    <div className="grid grid-cols-[20rem_1fr]">
      {/* A card: the picture framed on its own, the words under it on the panel, never over the photo. */}
      <Link
        to={feature.href}
        {...newTab(feature.href)}
        onClick={onNavigate}
        className={`group flex flex-col gap-4 border-r p-6 focus-visible:outline-none ${tone.rule}`}
      >
        <img src={feature.image} alt="" className="aspect-video w-full rounded-xl object-cover" />
        <span>
          <span className={`font-sans block text-lg font-semibold tracking-tight ${tone.on}`}>{feature.label}</span>
          {feature.description && (
            <span className={`font-sans mt-1.5 block text-[14px] leading-relaxed ${tone.link}`}>{feature.description}</span>
          )}
        </span>
      </Link>
      <div className="flex flex-col p-6">
        <div className="flex gap-12">
          <div>
            <ItemList title={title} items={items} onNavigate={onNavigate} play={play} />
          </div>
          {groups.map((group) => (
            <div key={group.title}>
              <ItemList title={group.title} items={group.items} onNavigate={onNavigate} play={play} />
            </div>
          ))}
        </div>
        {href && (
          <Link
            to={href}
            onClick={onNavigate}
            aria-label={labels.allOf(label)}
            className={`font-sans mt-auto inline-flex self-end whitespace-nowrap rounded-full border px-4 py-2 text-[14px] tracking-tight transition-colors focus-visible:outline-none ${tone.pill}`}
          >
            {labels.all}
          </Link>
        )}
      </div>
    </div>
  )
}

function PanelContent({ section, onNavigate, labels, play }: { section: NavSection; onNavigate: () => void; labels: NavLabels; play: string }) {
  const { label, href, items = [], itemsTitle = label, groups = [] } = section
  // The card shows the first item with a picture, so the list can still open on one without.
  const feature = items.find(({ image }) => image)
  return feature ? (
    <FeaturedItems label={label} href={href} title={itemsTitle} feature={feature} items={items} groups={groups} onNavigate={onNavigate} labels={labels} play={play} />
  ) : (
    <div className="flex gap-12 p-6">
      <div>
        <ItemList title={itemsTitle} items={items} onNavigate={onNavigate} play={play} />
      </div>
      {groups.map((group) => (
        <div key={group.title}>
          <ItemList title={group.title} items={group.items} onNavigate={onNavigate} play={play} />
        </div>
      ))}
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
  // Counts openings from closed, so the list plays in again each time.
  const [opening, setOpening] = useState(0)
  // The blur is portaled to body, which the server render has no access to.
  const [mounted, setMounted] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const blur = useRef<HTMLDivElement>(null)

  useEffect(() => setMounted(true), [])

  // A featured image is only created on the first hover, too late to decode before the panel shows: fetch them up front.
  const featured = sections.flatMap(({ items }) => items?.find(({ image }) => image)?.image ?? []).join('\n')
  useEffect(() => {
    if (!featured) return
    for (const src of featured.split('\n')) new Image().src = src
  }, [featured])

  // Before paint, so the blur never shows a frame cut to the previous section's height.
  useLayoutEffect(() => {
    if (open && panel.current && blur.current) blur.current.style.top = `${panel.current.getBoundingClientRect().bottom}px`
  }, [open, shown, mounted])

  const show = (section: NavSection) => {
    if (!section.items?.[0]) return setOpen(undefined)
    if (!open) setOpening((n) => n + 1)
    setOpen(section.label)
    setShown(section.label)
  }
  const close = () => setOpen(undefined)
  const section = sections.find(({ label }) => label === shown)

  // No transition: Chromium can composite a background-color transition, and a composited layer
  // inside the backdrop-filtered header blinks as it comes and goes (see hover.ts).
  const tabClass = (label: string) =>
    `font-sans flex items-center gap-1 rounded-full px-4 py-2 text-base tracking-tight focus-visible:outline-none ${tone.tab} ${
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
        const chevron = expandable && (
          // The chevron's stroke spans the middle half of its box; the margin cancels the blank quarter on its right.
          <ChevronIcon
            width={12}
            height={12}
            className="-mr-[3px]"
            turnClassName={`origin-center transition-transform duration-200 ease-out ${open === s.label ? '-rotate-90' : 'rotate-90'}`}
          />
        )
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
            {chevron}
          </Link>
        ) : (
          <button key={s.label} type="button" onClick={() => show(s)} {...props}>
            {s.label}
            {chevron}
          </button>
        )
      })}
      {mounted &&
        createPortal(
          // Portaled: the header's backdrop-filter makes it a backdrop root, so a blur inside it never reaches the page.
          <div
            ref={blur}
            aria-hidden
            // The blur itself eases between 0px and its full radius: Chromium snaps an opacity fade on a backdrop-filter.
            // visibility rides the transition, so it only flips to hidden once the blur has run out.
            className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 transition-[backdrop-filter,visibility] duration-150 ${
              open ? 'visible backdrop-blur-md' : 'invisible backdrop-blur-[0px]'
            }`}
          />,
          document.body,
        )}
      {/* The strip above keeps the hover alive on the diagonal from a centered tab to the content, across the rest of the bar.
          h-4 reaches the tabs' bottom edge and no further: any taller and it covers them, stealing their hover. */}
      <div
        ref={panel}
        className={`absolute inset-x-0 top-[calc(100%+1px)] border-b ${tone.rule} ${tone.surface} transition-[opacity,visibility] duration-150 before:absolute before:inset-x-0 before:bottom-full before:h-4 ${
          open ? 'visible opacity-100' : 'invisible opacity-0'
        }`}
      >
        <div className={`mx-auto w-[calc(100%-4rem)] max-w-4xl border-x ${tone.rule}`}>
          {section && <PanelContent section={section} onNavigate={close} labels={labels} play={`${shown}-${opening}`} />}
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
        className={`font-sans whitespace-nowrap px-1 py-2 text-base tracking-tight transition-colors focus-visible:outline-none ${tone.toggle}`}
      >
        {open ? labels.close : labels.menu}
      </button>
      <nav
        id="mobile-nav"
        className={`absolute inset-x-0 top-full h-[calc(100dvh-4.5rem)] border-t ${tone.rule} ${tone.surface} transition-opacity duration-200 ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {sections.map(({ label, href, items, itemsTitle, groups = [] }) => (
          <Fragment key={label}>
            {href ? (
              <Link
                to={href}
                tabIndex={open ? 0 : -1}
                onClick={() => setOpen(false)}
                aria-current={current === label ? 'page' : undefined}
                className={`font-sans block whitespace-nowrap border-b px-6 py-5 text-base tracking-tight ${tone.rule} ${
                  current === label ? tone.on : tone.off
                }`}
              >
                {label}
              </Link>
            ) : (
              <p className={`font-sans whitespace-nowrap border-b px-6 py-5 text-base tracking-tight ${tone.rule} ${tone.off}`}>
                {label}
              </p>
            )}
            {itemsTitle && (
              <p className={`font-sans border-b py-4 pl-10 pr-6 text-[14px] tracking-tight ${tone.rule} ${tone.muted}`}>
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
                className={`font-sans flex items-center gap-1.5 border-b py-4 pl-10 pr-6 text-[14px] ${tone.rule} ${tone.link}`}
              >
                <ItemLabel {...item} />
              </Link>
            ))}
            {groups.map((group) => (
              <Fragment key={group.title}>
                <p className={`font-sans border-b py-4 pl-10 pr-6 text-[14px] tracking-tight ${tone.rule} ${tone.muted}`}>{group.title}</p>
                {group.items.map((item) => (
                  <Link
                    key={item.href}
                    to={item.href}
                    {...newTab(item.href)}
                    tabIndex={open ? 0 : -1}
                    onClick={() => setOpen(false)}
                    className={`font-sans flex items-center gap-1.5 border-b py-4 pl-10 pr-6 text-[14px] ${tone.rule} ${tone.link}`}
                  >
                    <ItemLabel {...item} />
                  </Link>
                ))}
              </Fragment>
            ))}
          </Fragment>
        ))}
      </nav>
    </div>
  )
}
