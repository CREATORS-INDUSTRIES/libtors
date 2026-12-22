import { Frame, FrameBox, Line } from './Page'
import { useTheme } from './theme'

export interface FooterLink {
  label: string
  href: string
  external?: boolean
}

export interface FooterSection {
  title: string
  links: FooterLink[]
}

const TONE = {
  dark: { title: 'text-white', muted: 'text-white/50', link: 'text-white/50 transition-colors hover:text-white', mark: '' },
  // The logo is white art: invert draws it black, exact for a single-ink image.
  light: { title: 'text-[#0A0A0A]', muted: 'text-[#0A0A0A]/50', link: 'text-[#0A0A0A]/55 transition-colors hover:text-[#0A0A0A]', mark: 'invert' },
}

// The footer continues the page frame, so the same lines and cells close the site.
export default function SiteFooter({
  sections,
  logo,
  copyright,
  location,
}: {
  sections: FooterSection[]
  logo: { src: string; alt: string; width?: number; height?: number }
  copyright: string
  location: string
}) {
  const tone = TONE[useTheme()]
  return (
    <Frame as="footer">
      <div className="font-sans text-[15px] tracking-tight">
        <Line />
        <FrameBox>
          {/* No dividers: the logo stands at the left as tall as the links, the three columns sit together at the right, one width each so the gaps read even. */}
          <div className="flex items-stretch justify-between gap-10 px-6 py-8 md:py-10">
            {/* Takes the free width and the row's height; the image hangs from its left at full height, as wide as its ratio needs. */}
            <div className="relative min-w-0 flex-1 self-stretch">
              <img src={logo.src} alt={logo.alt} width={logo.width} height={logo.height} className={`absolute left-0 top-0 h-full w-auto ${tone.mark}`} />
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3">
              {sections.map((section) => (
                <div key={section.title} className="flex w-32 flex-col gap-4 md:w-36">
                  <p className={`font-medium ${tone.title}`}>{section.title}</p>
                  <ul className="flex flex-col gap-2.5">
                    {section.links.map((link) => (
                      <li key={link.label}>
                        <a href={link.href} {...(link.external ? { target: '_blank', rel: 'noreferrer' } : {})} className={tone.link}>
                          {link.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </FrameBox>
        <Line />
        <FrameBox>
          <div className={`flex items-center justify-between gap-6 px-6 py-6 font-['JetBrains_Mono',monospace] text-[12px] uppercase tracking-widest ${tone.muted}`}>
            <span>{copyright}</span>
            <span>{location}</span>
          </div>
        </FrameBox>
      </div>
    </Frame>
  )
}
