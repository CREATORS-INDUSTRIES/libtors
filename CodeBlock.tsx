import { useTheme } from './theme'
import { highlight, type Lang } from './highlight'
import { useCopy } from './useCopy'

export function CodeBlock({ children, lang }: { children: string; lang: Lang }) {
  const light = useTheme() === 'light'
  return (
    <pre className={light ? 'dm-mono overflow-x-auto rounded-lg border border-ink/10 bg-ink/[0.03] p-5 text-[0.8rem] leading-relaxed text-ink/85' : 'dm-mono overflow-x-auto rounded-lg border border-white/10 bg-white/[0.04] p-5 text-[0.8rem] leading-relaxed text-white/85'}>
      {highlight(children, lang)}
    </pre>
  )
}

// BibTeX block with a copy footer, Anthropic-style.
export function CitationBlock({ citation }: { citation: string }) {
  const light = useTheme() === 'light'
  const { copied, copy } = useCopy(2000)
  return (
    <div className={light ? 'overflow-hidden rounded-lg border border-ink/10 bg-ink/[0.03]' : 'overflow-hidden rounded-lg border border-white/10 bg-white/[0.04]'}>
      <pre className={light ? 'dm-mono overflow-x-auto p-5 text-[0.8rem] leading-relaxed text-ink/85' : 'dm-mono overflow-x-auto p-5 text-[0.8rem] leading-relaxed text-white/85'}>
        {highlight(citation, 'bibtex')}
      </pre>
      <button
        type="button"
        onClick={() => copy(citation)}
        className={light ? 'dm-mono flex w-full items-center justify-end gap-2 border-t border-ink/10 px-5 py-3 text-[0.65rem] uppercase tracking-[0.2em] text-ink/50 transition-colors hover:text-ink' : 'dm-mono flex w-full items-center justify-end gap-2 border-t border-white/10 px-5 py-3 text-[0.65rem] uppercase tracking-[0.2em] text-white/50 transition-colors hover:text-white'}
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}
