import { useId } from 'react'

interface SparklineProps {
  data: number[]
  color: string
  width?: number
  height?: number
  className?: string
  title?: string
}

/** Small smoothed area chart. Renders a flat baseline when there is no data. */
export function Sparkline({ data, color, width = 64, height = 22, className, title }: SparklineProps) {
  const gid = useId()
  const pad = 2
  const values = data.length > 1 ? data : [0, ...(data.length ? data : [0])]
  const max = Math.max(...values, 1)
  const stepX = (width - pad * 2) / (values.length - 1)
  const pts = values.map((v, i) => [pad + i * stepX, height - pad - (v / max) * (height - pad * 2)] as const)

  // Catmull-Rom → cubic Bézier for a soft line.
  let d = `M ${pts[0][0]} ${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2[0]} ${p2[1]}`
  }
  const area = `${d} L ${pts[pts.length - 1][0]} ${height} L ${pts[0][0]} ${height} Z`

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={className} role="img" aria-label={title}>
      {title && <title>{title}</title>}
      <defs>
        <linearGradient id={gid} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.35} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gid})`} />
      <path d={d} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
