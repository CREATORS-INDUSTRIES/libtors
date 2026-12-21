// turnClassName rotates an inner <g>, not the <svg>, so a turning chevron never lifts onto its own layer (see hover.ts).
export default function ChevronIcon({
  width = 16,
  height = 16,
  className = '',
  turnClassName,
}: {
  width?: number
  height?: number
  className?: string
  turnClassName?: string
}) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={width} height={height} viewBox="0 0 24 24" fill="none" className={className}>
      <g className={turnClassName}>
        <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  )
}
