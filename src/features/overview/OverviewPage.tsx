import { useContext, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Activity, ArrowRight, ArrowUpRight, BriefcaseMedical, Droplet, FileText, HeartPulse, Plus, Scale, Upload } from 'lucide-react'
import { ProfileContext } from '../../app/profileStore'
import { useClock } from '../../app/ClockContext'
import { useSession } from '../../app/SessionContext'
import { formatDayDisplay, formatInstantLocal } from '../../domain/dates'
import type { MetricKey } from '../../domain/models'
import { buildTimeline, filterReadingsByWindow, formatReadingDisplay, formatReadingValue, getLatestReadings, getRegionCounts, METRIC_META, METRIC_ORDER } from '../../domain/selectors'
import { RevealText } from '../../ui/Atmosphere'
import { Button } from '../../ui/primitives'
import { BodyMap } from '../map/BodyMap'
import { DocumentSearch } from '../records/DocumentSearch'
import { ReadingEditor } from '../tracking/ReadingEditor'
import { TrendChart } from '../tracking/TrendChart'

const metricIcons = { bp: Activity, pulse: HeartPulse, weight: Scale, glucose: Droplet }
const metricLabels = { bp: 'Blood pressure', pulse: 'Pulse', weight: 'Weight', glucose: 'Blood sugar' }

export function OverviewPage() {
  const navigate = useNavigate()
  const profile = useContext(ProfileContext)?.activeProfile
  const { nowMs } = useClock()
  const { session, openUploadModal, openReadingModal, openPackModal } = useSession()
  const [chartMetric, setChartMetric] = useState<MetricKey>('bp')
  const counts = useMemo(() => getRegionCounts(session.documents), [session.documents])
  const latest = useMemo(() => getLatestReadings(session.readings), [session.readings])
  const timeline = useMemo(() => buildTimeline(session.documents, session.readings, 'all')
    .flatMap(group => group.items).slice(0, 5), [session.documents, session.readings])
  const history = useMemo(() => filterReadingsByWindow(session.readings, chartMetric, 'all', nowMs, 'asc'),
    [session.readings, chartMetric, nowMs])

  function readingTile(metric: MetricKey) {
    const reading = latest[metric]
    const Icon = metricIcons[metric]
    return (
      <button key={metric} className={'vital-tile vital-' + metric} onClick={() => openReadingModal({ metric })}
        aria-label={'Add reading for ' + metricLabels[metric] + (reading ? ', latest ' + formatReadingDisplay(reading) : '')}>
        <span className="tile-label"><span className="tile-icon"><Icon size={19} /></span>{metricLabels[metric]}<Plus size={14} className="tile-add" /></span>
        <span className="vital-value">{reading ? formatReadingValue(reading) : '—'} <small>{METRIC_META[metric].unit}</small></span>
        <span className="tile-date">{reading ? formatInstantLocal(reading.measuredAt) : 'Add first reading'}</span>
      </button>
    )
  }

  return (
    <div className="health-home">
      <div className="overview-heading">
        <div>
          <p className="section-label"><span className="status-dot" />{profile && profile.relation !== 'Self' ? profile.relation : 'Personal overview'}</p>
          <h1><RevealText text={profile && profile.relation !== 'Self' ? profile.name + '’s health records' : 'My health records'} /></h1>
        </div>
        <div className="overview-actions">
          <DocumentSearch placeholder="Search records" enableSlashShortcut />
          <Button variant="primary" onClick={() => openUploadModal()}><Upload size={16} />Upload report</Button>
        </div>
      </div>

      <section className="overview-hero" aria-label="Body overview and latest readings">
        <div className="atlas-heading"><h2>Body overview</h2><p>Select a region to view or add reports.</p></div>
        <div className="atlas-layout">
          <div className="vital-stack left">{readingTile('bp')}{readingTile('pulse')}</div>
          <BodyMap counts={counts} onSelectEmptyRegion={region => openUploadModal({ preselectedRegions: [region] })}
            onSelectGeneral={() => navigate('/records/general')} />
          <div className="vital-stack right">{readingTile('glucose')}{readingTile('weight')}</div>
        </div>
      </section>
      <ReadingEditor />

      <section className="activity-scroll"><div className="activity-section">
        <div className="section-intro"><h2><RevealText text="Recent activity" /></h2>
          <ul className="recent-events">
            {session.activity.slice(0, 3).map(event => {
              const doc = event.targetType === 'document' && session.documents.find(record => record.id === event.targetId)
              const packId = event.targetType === 'grant' && session.grants.find(grant => grant.id === event.targetId)?.packId
              const link = doc ? '/record/' + doc.id : event.targetType === 'document' ? '/records' : packId ? '/pack/' + packId : '/visit-pack'
              const label = event.targetType === 'document' ? 'Report opened' : {
                grant: 'Pack shared', open: 'Pack preview opened', revoke: 'Pack access stopped', deny: 'Preview access denied',
              }[event.action]
              return <li key={event.id}><Link to={link}><strong>{label}</strong>
                <small>{formatInstantLocal(event.at)}</small><ArrowUpRight size={14} /></Link></li>
            })}
            {!session.activity.length && <li className="empty-feed">Report views and visit-pack activity will appear here.</li>}
          </ul>
        </div>
        <div><div className="timeline-heading"><h2>Timeline</h2>
          <Link className="text-link" to="/timeline">View full timeline <ArrowRight size={16} /></Link>
        </div>
        <ul className="activity-feed" aria-label="Recent timeline entries">
          {timeline.map(item => {
            const report = item.kind === 'document'
            const Icon = report ? FileText : metricIcons[item.reading.metric]
            return <li key={item.key}><Link to={report ? '/record/' + item.id : '/tracking?metric=' + item.reading.metric}>
              <span className="feed-icon"><Icon size={18} /></span>
              <span className="feed-copy"><strong>{report ? item.document.title : metricLabels[item.reading.metric]}</strong>{' '}
                <small>{report ? item.document.categoryName : formatReadingDisplay(item.reading)}</small></span>{' '}
              <time dateTime={item.day}>{formatDayDisplay(item.day)}</time><ArrowUpRight size={16} />
            </Link></li>
          })}
          {!timeline.length && <li className="empty-feed">No reports yet. Upload a report or add a reading to start your timeline.</li>}
        </ul></div>
      </div></section>

      <section className="history-section">
        <div className="history-main">
          <p className="section-label">Reading history</p><h2><RevealText text="Historical trends" /></h2>
          <div role="group" aria-label="Chart metric" className="metric-switch">{METRIC_ORDER.map(metric =>
            <button key={metric} type="button" aria-pressed={chartMetric === metric} onClick={() => setChartMetric(metric)}>{metricLabels[metric]}</button>)}</div>
          <TrendChart compact metric={chartMetric} readings={history} onAddReading={() => openReadingModal({ metric: chartMetric })} />
          <Link className="text-link" to={'/tracking?metric=' + chartMetric}>View reading history <ArrowRight size={16} /></Link>
        </div>
        <aside className="pack-panel"><BriefcaseMedical size={36} strokeWidth={1.4} /><div>
          <p className="section-label">Visit pack</p><h2>Prepare for a visit</h2>
          <p>Choose the reports and readings to bring to your appointment.</p></div>
          <div className="pack-actions"><Button onClick={() => openPackModal()}>Create pack <ArrowRight size={16} /></Button>
            <Link to="/visit-pack">View packs <ArrowUpRight size={15} /></Link></div>
        </aside>
      </section>
    </div>
  )
}
