import { useMemo, useState } from 'react'
import { FolderOpen, List, User } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { Region } from '../../domain/models'
import { BODY_REGIONS, REGION_MAP, getRegionAriaLabel, type BodyView } from '../../domain/regions'
import { UI_COPY } from '../../data/fixtures'
import { ATLAS_HEIGHT, ATLAS_WIDTH, getShapesForView, type RegionShape } from './bodyAtlasData'

export interface BodyMapProps {
  counts: Record<Region, number>
  onSelectEmptyRegion: (region: Region) => void
  onSelectGeneral: () => void
  compact?: boolean
}

interface PositionedCallout {
  shape: RegionShape
  count: number
  side: 'left' | 'right'
  labelY: number
  accent: string
  label: string
}

function layoutCallouts(
  shapes: readonly RegionShape[],
  counts: Record<Region, number>,
): PositionedCallout[] {
  const occupied = shapes.filter((s) => (counts[s.id] ?? 0) > 0)
  const left = occupied
    .filter((s) => s.preferredSide === 'left')
    .sort((a, b) => a.anchorY - b.anchorY)
  const right = occupied
    .filter((s) => s.preferredSide === 'right')
    .sort((a, b) => a.anchorY - b.anchorY)

  const spread = (items: RegionShape[], side: 'left' | 'right'): PositionedCallout[] => {
    const minGap = 58
    const minY = 58
    const maxY = 740
    const ys = items.map((s) => Math.max(minY, Math.min(maxY, s.anchorY)))

    for (let i = 1; i < ys.length; i += 1) {
      if (ys[i] - ys[i - 1] < minGap) {
        ys[i] = ys[i - 1] + minGap
      }
    }
    for (let i = ys.length - 1; i >= 0; i -= 1) {
      if (ys[i] > maxY) ys[i] = maxY
      if (i > 0 && ys[i] - ys[i - 1] < minGap) {
        ys[i - 1] = Math.max(minY, ys[i] - minGap)
      }
    }

    return items.map((shape, idx) => ({
      shape,
      count: counts[shape.id] ?? 0,
      side,
      labelY: ys[idx],
      accent: REGION_MAP[shape.id].accent,
      label: REGION_MAP[shape.id].shortLabel,
    }))
  }

  return [...spread(left, 'left'), ...spread(right, 'right')]
}

export function BodyMap({ counts, onSelectEmptyRegion, onSelectGeneral }: BodyMapProps) {
  const navigate = useNavigate()
  const [view, setView] = useState<BodyView>('front')
  const [showListMode, setShowListMode] = useState(false)
  const [hoveredId, setHoveredId] = useState<Region | null>(null)

  const shapes = useMemo(() => getShapesForView(view), [view])
  const callouts = useMemo(() => layoutCallouts(shapes, counts), [shapes, counts])
  const generalCount = counts.general ?? 0
  const occupiedCount = BODY_REGIONS.filter((r) => (counts[r.id] ?? 0) > 0).length

  const handleActivate = (regionId: Region) => {
    if ((counts[regionId] ?? 0) > 0) {
      navigate(`/records/${regionId}`)
    } else {
      onSelectEmptyRegion(regionId)
    }
  }

  const orderedListRegions = useMemo(() => {
    return [...BODY_REGIONS].sort((a, b) => {
      const ca = counts[a.id] ?? 0
      const cb = counts[b.id] ?? 0
      if ((ca > 0) !== (cb > 0)) return cb > 0 ? 1 : -1
      return a.label.localeCompare(b.label)
    })
  }, [counts])

  const useTextListFallback = callouts.length > 8 || showListMode
  const baseImageHref = view === 'front' ? '/body/body-front-base.png' : '/body/body-back-base.png'

  return (
    <section
      aria-label="Interactive body map"
      className="body-atlas"
    >
      <div className="atlas-tools">
          <div
            role="group"
            aria-label="Body map view"
            className="inline-flex rounded-[10px] bg-[#f0f3f6] p-1"
          >
            {(['front', 'back'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={`min-h-8 cursor-pointer rounded-[7px] px-3.5 py-1 text-sm font-semibold transition-all ${
                  view === v
                    ? 'bg-white text-[#17283e] shadow-[0_1px_5px_rgba(27,48,72,0.11)]'
                    : 'text-[#58697e] hover:text-[#17283e]'
                }`}
              >
                {v === 'front' ? 'Front' : 'Back'}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={showListMode}
            onClick={() => setShowListMode((prev) => !prev)}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] bg-[#f0f3f6] px-3 py-1 text-xs font-semibold text-[#58697e] hover:bg-[#e5ecf3] hover:text-[#17283e] sm:inline-flex"
            title="Switch between body map and list"
          >
            {showListMode ? <User className="h-3.5 w-3.5" /> : <List className="h-3.5 w-3.5" />}
            {showListMode ? 'Map' : 'List'}
          </button>
      </div>

      {!useTextListFallback ? (
        <div className="mv-atlas-stage relative mx-auto mt-2 w-full">
          <svg
            viewBox={`-175 10 ${ATLAS_WIDTH + 350} ${ATLAS_HEIGHT - 16}`}
            className="relative z-10 mx-auto block h-auto w-full max-w-[740px] select-none"
            role="img"
            aria-label={`${view === 'front' ? 'Front' : 'Back'} body map with ${occupiedCount} occupied ${occupiedCount === 1 ? 'region' : 'regions'}`}
          >
            <defs>
              {BODY_REGIONS.map((region) => (
                <linearGradient
                  key={`grad-${region.id}`}
                  id={`mv-tint-${region.id}`}
                  x1="0"
                  y1="0"
                  x2="0.6"
                  y2="1"
                >
                  <stop offset="0%" stopColor={region.accent} />
                  <stop offset="100%" stopColor={region.accentDeep} />
                </linearGradient>
              ))}
              <radialGradient id="mv-ground-shadow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#94a8be" stopOpacity="0.34" />
                <stop offset="60%" stopColor="#b8c7d8" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#b8c7d8" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Sleek diffused ground shadow */}
            <ellipse cx="270" cy="776" rx="108" ry="11" fill="url(#mv-ground-shadow)" />

            {/* Studio-rendered sculpted faceted base figure */}
            <image
              href={baseImageHref}
              x={0}
              y={0}
              width={ATLAS_WIDTH}
              height={ATLAS_HEIGHT}
              pointerEvents="none"
              className="mv-body-figure"
            />

            {/* Pixel-aligned multiply-blend highlight layer + interactive hit targets */}
            {shapes.map((shape) => {
              const count = counts[shape.id] ?? 0
              const isOccupied = count > 0
              const isHovered = hoveredId === shape.id
              const regionMeta = REGION_MAP[shape.id]
              return (
                <path
                  key={`${view}-${shape.id}`}
                  d={shape.d}
                  role="button"
                  tabIndex={0}
                  data-region-id={shape.id}
                  data-view={view}
                  data-count={count}
                  aria-label={getRegionAriaLabel(shape.id, count)}
                  fill={
                    isOccupied
                      ? `url(#mv-tint-${shape.id})`
                      : isHovered
                        ? 'rgba(32, 94, 181, 0.14)'
                        : 'transparent'
                  }
                  fillOpacity={isOccupied ? (isHovered ? 0.98 : 0.88) : 1}
                  stroke={isHovered ? (isOccupied ? regionMeta.accentDeep : '#205eb5') : 'transparent'}
                  strokeOpacity={isHovered ? 0.85 : 0}
                  strokeWidth={1.6}
                  vectorEffect="non-scaling-stroke"
                  style={isOccupied ? { mixBlendMode: 'multiply' } : undefined}
                  className="mv-svg-zone"
                  onMouseEnter={() => setHoveredId(shape.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === shape.id ? null : prev))}
                  onClick={() => handleActivate(shape.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleActivate(shape.id)
                    }
                  }}
                />
              )
            })}

            {/* Sleek elbowed leader lines + sharp rounded callouts */}
            <g className="hidden sm:inline">
              {callouts.map((c) => {
                const isHovered = hoveredId === c.shape.id
                const pillW = 196
                const pillH = 44
                const pillX = c.side === 'left' ? -158 : ATLAS_WIDTH - 38
                const elbowX = c.side === 'left' ? 76 : ATLAS_WIDTH - 76
                const lineEndX = c.side === 'left' ? pillX + pillW : pillX
                const bendY = c.labelY + (c.shape.anchorY - c.labelY) * 0.25
                const pathD = `M ${c.shape.anchorX} ${c.shape.anchorY} L ${elbowX} ${bendY} L ${lineEndX} ${c.labelY}`

                return (
                  <g key={`callout-${view}-${c.shape.id}`}>
                    <path
                      d={pathD}
                      fill="none"
                      stroke={c.accent}
                      strokeOpacity={isHovered ? 1 : 0.72}
                      strokeWidth={isHovered ? 2.1 : 1.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                    {isHovered && (
                      <circle
                        cx={c.shape.anchorX}
                        cy={c.shape.anchorY}
                        r="11"
                        fill={c.accent}
                        fillOpacity="0.18"
                        pointerEvents="none"
                      />
                    )}
                    <circle
                      cx={c.shape.anchorX}
                      cy={c.shape.anchorY}
                      r={isHovered ? 6.5 : 5.5}
                      fill={c.accent}
                      stroke="#FFFFFF"
                      strokeWidth="2.5"
                      pointerEvents="none"
                    />
                    <g
                      role="button"
                      tabIndex={-1}
                      aria-hidden="true"
                      onMouseEnter={() => setHoveredId(c.shape.id)}
                      onMouseLeave={() => setHoveredId((prev) => (prev === c.shape.id ? null : prev))}
                      onClick={() => handleActivate(c.shape.id)}
                      className="mv-callout-pill cursor-pointer"
                    >
                      <rect
                        x={pillX}
                        y={c.labelY - pillH / 2}
                        width={pillW}
                        height={pillH}
                        rx="11"
                        fill="#FFFFFF"
                        stroke={isHovered ? c.accent : '#d8e2ee'}
                        strokeWidth={isHovered ? 1.6 : 1.1}
                      />
                      <text
                        x={pillX + 16}
                        y={c.labelY + 5.5}
                        fontSize="17.5"
                        fontWeight="600"
                        letterSpacing="-0.015em"
                        fill="#0b1d3a"
                        style={{ fontFamily: 'var(--font-sans)' }}
                      >
                        {c.label}
                      </text>
                      <circle
                        cx={pillX + pillW - 24}
                        cy={c.labelY}
                        r="13"
                        fill={REGION_MAP[c.shape.id].accentTint}
                      />
                      <text
                        x={pillX + pillW - 24}
                        y={c.labelY + 5}
                        fontSize="15"
                        fontWeight="700"
                        textAnchor="middle"
                        fill={REGION_MAP[c.shape.id].accentInk}
                        style={{ fontFamily: 'var(--font-sans)' }}
                      >
                        {c.count}
                      </text>
                    </g>
                  </g>
                )
              })}
            </g>
          </svg>

          {/* Floating hover hint positioned absolutely to prevent any vertical layout shift */}
          {hoveredId && (counts[hoveredId] ?? 0) === 0 && (
            <div className="pointer-events-none absolute inset-x-0 bottom-2 z-20 hidden justify-center sm:flex">
              <span className="rounded-full border border-[#0b1d3a]/10 bg-[#0b1d3a]/90 px-3.5 py-1 text-xs font-medium tracking-tight text-white shadow-md backdrop-blur-md">
                Tap {REGION_MAP[hoveredId].label} to add a report
              </span>
            </div>
          )}

          {/* Clean mobile pills below the figure (zero clipping on 360px!) */}
          {callouts.length > 0 && (
            <div
              className="relative z-20 mt-2 flex flex-wrap justify-center gap-2 pb-1 sm:hidden"
              aria-label="Regions with records"
            >
              {callouts.map((c) => (
                <button
                  key={`chip-${c.shape.id}`}
                  type="button"
                  onClick={() => handleActivate(c.shape.id)}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[#dfe6ee] bg-white px-3.5 py-2 text-sm font-bold text-[#17283e] shadow-xs hover:bg-[#eaf3ff]"
                >
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: c.accent }}
                    aria-hidden="true"
                  />
                  <span>{REGION_MAP[c.shape.id].label}</span>
                  <span
                    className="flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold"
                    style={{
                      backgroundColor: REGION_MAP[c.shape.id].accentTint,
                      color: REGION_MAP[c.shape.id].accentInk,
                    }}
                  >
                    {c.count}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div
          className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
          role="list"
          aria-label="Body regions list"
        >
          {orderedListRegions.map((region) => {
            const count = counts[region.id] ?? 0
            return (
              <button
                key={region.id}
                type="button"
                role="listitem"
                aria-label={getRegionAriaLabel(region.id, count)}
                onClick={() => handleActivate(region.id)}
                className="flex min-h-12 cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#e0e7ed] bg-white px-4 py-2.5 text-left text-sm hover:bg-[#eaf3ff]"
              >
                <span className="flex items-center gap-2.5 font-semibold text-[#17283e]">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: count > 0 ? region.accent : '#cbd5e1' }}
                    aria-hidden="true"
                  />
                  {region.label}
                </span>
                <span className="text-xs font-semibold text-[#58697e]">
                  {count === 0 ? '+ Add report' : `${count} ${count === 1 ? 'report' : 'reports'}`}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* Calm footer matching reference: legend left, General pill right */}
      <div className="atlas-footer">
        <div className="atlas-key">
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-3.5 w-3.5 rounded-full"
              style={{
                background:
                  'conic-gradient(#8a68ef 0deg 90deg, #f05c78 90deg 180deg, #12b59a 180deg 270deg, #4388f2 270deg 360deg)',
              }}
            />
            With records
          </span>
          <span className="inline-flex items-center gap-2">
            <span aria-hidden="true" className="h-3.5 w-3.5 rounded-full bg-[#cbd5e1]" />
            No records
          </span>
        </div>

        <button
          type="button"
          onClick={onSelectGeneral}
          aria-label={getRegionAriaLabel('general', generalCount)}
          title={UI_COPY.generalFolderHint}
          className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-[10px] bg-[#f2f6f9] px-3.5 py-2 text-sm font-semibold text-[#17283e] hover:bg-[#e5eef7]"
        >
          <FolderOpen className="h-4 w-4 text-[#58697e]" aria-hidden="true" />
          <span>General ({generalCount})</span>
        </button>
      </div>
    </section>
  )
}
