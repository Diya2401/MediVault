import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { LineChart as LineChartIcon, Plus } from 'lucide-react'
import type { MetricKey, Reading } from '../../domain/models'
import { formatAxisDate, formatInstantLocal } from '../../domain/dates'
import { GLUCOSE_CONTEXT_LABELS, METRIC_META } from '../../domain/selectors'
import { UI_COPY } from '../../data/fixtures'
import { Button, EmptyState } from '../../ui/primitives'

interface TrendChartProps {
  compact?: boolean
  metric: MetricKey
  readings: readonly Reading[] // already filtered and sorted ascending by measuredAt
  onAddReading: () => void
}

interface ChartPoint {
  id: string
  ts: number
  label: string
  systolic?: number
  diastolic?: number
  value?: number
  context?: string
}

function DiamondDot(props: { cx?: number; cy?: number; fill?: string }) {
  const { cx, cy, fill } = props
  if (typeof cx !== 'number' || typeof cy !== 'number') return null
  return (
    <polygon
      points={`${cx},${cy - 5} ${cx + 5},${cy} ${cx},${cy + 5} ${cx - 5},${cy}`}
      fill={fill ?? '#6366f1'}
      stroke="#FFFFFF"
      strokeWidth={1.5}
    />
  )
}

function formatSigned(n: number, decimals = 0): string {
  const rounded = decimals > 0 ? Number(n.toFixed(decimals)) : Math.round(n)
  if (rounded === 0) return '0'
  return rounded > 0 ? `+${rounded}` : `${rounded}`
}

export function TrendChart({ metric, readings, onAddReading, compact = false }: TrendChartProps) {
  const meta = METRIC_META[metric]

  if (readings.length === 0) {
    return (
      <EmptyState
        icon={<LineChartIcon className="h-5 w-5" aria-hidden="true" />}
        title={UI_COPY.emptyChart}
        description={`No ${meta.label.toLowerCase()} entries in this date range.`}
        action={
          <Button variant="primary" size="sm" onClick={onAddReading}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add reading
          </Button>
        }
      />
    )
  }

  const data: ChartPoint[] = readings.map((r) => {
    const ts = Date.parse(r.measuredAt)
    if (r.metric === 'bp') {
      return {
        id: r.id,
        ts,
        label: formatInstantLocal(r.measuredAt),
        systolic: r.systolic,
        diastolic: r.diastolic,
      }
    }
    return {
      id: r.id,
      ts,
      label: formatInstantLocal(r.measuredAt),
      value: r.value,
      context: r.metric === 'glucose' ? GLUCOSE_CONTEXT_LABELS[r.context] : undefined,
    }
  })

  const single = data.length === 1
  const minTs = data[0].ts
  const maxTs = data[data.length - 1].ts
  const domain: [number, number] =
    minTs === maxTs ? [minTs - 3_600_000, maxTs + 3_600_000] : [minTs, maxTs]

  // Purely descriptive summary stats (no medical interpretation, thresholds, or colour ratings)
  const bpStats =
    metric === 'bp'
      ? (() => {
          const sys = data.map((d) => d.systolic!)
          const dia = data.map((d) => d.diastolic!)
          const sysDelta = sys[sys.length - 1] - sys[0]
          const diaDelta = dia[dia.length - 1] - dia[0]
          return {
            rangeLabel: `${Math.min(...sys)}–${Math.max(...sys)} / ${Math.min(...dia)}–${Math.max(...dia)} mmHg`,
            firstLabel: `${sys[0]}/${dia[0]} mmHg`,
            latestLabel: `${sys[sys.length - 1]}/${dia[dia.length - 1]} mmHg`,
            changeLabel: `${formatSigned(sysDelta)} / ${formatSigned(diaDelta)} mmHg`,
          }
        })()
      : null

  const scalarStats =
    metric !== 'bp'
      ? (() => {
          const vals = data.map((d) => d.value!)
          const decimals = meta.step === 'decimal' ? 1 : 0
          const delta = vals[vals.length - 1] - vals[0]
          return {
            rangeLabel: `${Math.min(...vals)}–${Math.max(...vals)} ${meta.unit}`,
            firstLabel: `${vals[0]} ${meta.unit}`,
            latestLabel: `${vals[vals.length - 1]} ${meta.unit}`,
            changeLabel: `${formatSigned(delta, decimals)} ${meta.unit}`,
          }
        })()
      : null

  const stats = bpStats ?? scalarStats!

  return (
    <div className="mv-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[#17283e]">
            {meta.label} ({meta.unit})
          </h3>
          <p className="mt-0.5 text-sm text-[#58697e]">
            {single
              ? 'One entry recorded so far.'
              : `${readings.length} recorded entries. Days without entries stay blank.`}
          </p>
        </div>
        {single && (
          <div className="rounded-xl bg-[#eaf3ff] px-3.5 py-1.5 text-sm font-bold text-[#1355a8]">
            {stats.latestLabel}
          </div>
        )}
      </div>

      {/* Neutral descriptive summary (no medical thresholds or red/green ratings) */}
      {!compact && !single && (
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl bg-[#f5f8fa] px-3.5 py-2.5">
            <p className="text-xs font-medium text-[#58697e]">Entries shown</p>
            <p className="mt-0.5 text-[15px] font-bold text-[#17283e]">{readings.length}</p>
          </div>
          <div className="rounded-xl bg-[#f5f8fa] px-3.5 py-2.5">
            <p className="text-xs font-medium text-[#58697e]">Lowest – Highest</p>
            <p className="mt-0.5 text-[15px] font-bold text-[#17283e]">{stats.rangeLabel}</p>
          </div>
          <div className="rounded-xl bg-[#f5f8fa] px-3.5 py-2.5">
            <p className="text-xs font-medium text-[#58697e]">First in range</p>
            <p className="mt-0.5 text-[15px] font-bold text-[#17283e]">{stats.firstLabel}</p>
          </div>
          <div className="rounded-xl bg-[#f5f8fa] px-3.5 py-2.5">
            <p className="text-xs font-medium text-[#58697e]">Change to latest</p>
            <p className="mt-0.5 text-[15px] font-bold text-[#17283e]">{stats.changeLabel}</p>
          </div>
        </div>
      )}

      <div
        className="mt-4 h-64 min-h-64 w-full min-w-0"
        aria-label={`${meta.label} trend chart in ${meta.unit}`}
      >
        <ResponsiveContainer width="100%" height={256} minWidth={0}>
          <LineChart data={data} margin={{ top: 14, right: 20, bottom: 8, left: 6 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5ecf4" />
            <XAxis
              dataKey="ts"
              type="number"
              domain={domain}
              tickFormatter={formatAxisDate}
              tick={{ fill: '#58697e', fontSize: 12 }}
              stroke="#cbd6e2"
              scale="time"
            />
            <YAxis
              tick={{ fill: '#58697e', fontSize: 12 }}
              stroke="#cbd6e2"
              width={52}
              label={{
                value: meta.unit,
                angle: -90,
                position: 'insideLeft',
                style: { fill: '#58697e', fontSize: 11 },
              }}
              domain={['dataMin - 4', 'dataMax + 4']}
            />
            <Tooltip
              labelFormatter={(_label, payload) => {
                const p = payload?.[0]?.payload as ChartPoint | undefined
                if (!p) return ''
                return p.context ? `${p.label} · ${p.context}` : p.label
              }}
              formatter={(val, name) => [`${val} ${meta.unit}`, String(name)]}
              contentStyle={{
                borderRadius: '12px',
                border: '1px solid #e0e7ed',
                fontSize: '13px',
                color: '#17283e',
              }}
            />
            <Legend wrapperStyle={{ fontSize: '12.5px', color: '#17283e', paddingTop: '6px' }} />
            {metric === 'bp' ? (
              <>
                <Line
                  type="linear"
                  dataKey="systolic"
                  name="Systolic (mmHg)"
                  stroke="#205eb5"
                  strokeWidth={single ? 0 : 2.25}
                  dot={{ r: 5, fill: '#205eb5', stroke: '#FFFFFF', strokeWidth: 1.8 }}
                  activeDot={{ r: 7 }}
                  isAnimationActive={false}
                />
                <Line
                  type="linear"
                  dataKey="diastolic"
                  name="Diastolic (mmHg)"
                  stroke="#6366f1"
                  strokeWidth={single ? 0 : 2.25}
                  strokeDasharray="6 4"
                  dot={<DiamondDot fill="#6366f1" />}
                  activeDot={{ r: 7 }}
                  isAnimationActive={false}
                />
              </>
            ) : (
              <Line
                type="linear"
                dataKey="value"
                name={`${meta.label} (${meta.unit})`}
                stroke="#205eb5"
                strokeWidth={single ? 0 : 2.25}
                dot={{ r: 5, fill: '#205eb5', stroke: '#FFFFFF', strokeWidth: 1.8 }}
                activeDot={{ r: 7 }}
                isAnimationActive={false}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {!compact && !single && (
        <p className="mt-2 text-xs text-[#58697e]">
          Values shown as recorded only (no doctor advice or health ratings). Check the table below for exact dates and times.
        </p>
      )}
    </div>
  )
}
