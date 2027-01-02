import { useMemo, useState } from 'react'
import {
  Award, BookCheck, BookOpen, Calendar, Clock3, Flame,
  Star, TrendingUp, Trophy,
} from 'lucide-react'

type Status = 'wishlist' | 'en_commande' | 'commande' | 'a_lire' | 'en_cours' | 'lu' | 'relu'
type Possession = 'possede' | 'vendu' | 'desire' | 'ebook' | 'audio' | 'commande'

interface ReadingSession {
  id: string
  user_book_id: string
  edition_id?: string | null
  start_date?: string | null
  end_date?: string | null
  pages_read: number
  format?: string | null
  rating?: number | null
}

interface BookEdition {
  id: string
  page_count?: number | null
  cover_url?: string | null
  publisher?: string | null
  format?: string | null
  has_sprayed_edges?: boolean | null
}

interface StatsUserBook {
  id: string
  status: Status
  possession: Possession
  pages_read: number
  start_date?: string | null
  end_date?: string | null
  rating?: number | null
  selected_cover_url?: string | null
  reading_sessions?: ReadingSession[]
  book: {
    id: string
    title: string
    author?: string | null
    publisher?: string | null
    genre?: string | null
    series_name?: string | null
    page_count?: number | null
    format?: string | null
    has_sprayed_edges?: boolean | null
    cover_url?: string | null
    editions?: BookEdition[]
  }
}

const MONTHS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc']
const CHART_COLORS = ['#c48f90', '#879b88', '#637e8d', '#d29f72', '#8c7d9a', '#faf7f2']

const STATUS_LABELS: Record<Status, string> = {
  wishlist: 'Wishlist',
  en_commande: 'En commande',
  commande: 'Commandé',
  a_lire: 'À lire (PAL)',
  en_cours: 'En cours',
  lu: 'Lu',
  relu: 'Relu',
}

const getCover = (item: StatsUserBook) =>
  item.selected_cover_url ||
  item.book.cover_url ||
  item.book.editions?.find(e => Boolean(e.cover_url))?.cover_url ||
  null

const getPages = (item: StatsUserBook, editionId?: string | null): number => {
  const editions = item.book.editions ?? []
  if (editionId) {
    const ed = editions.find(e => e.id === editionId)
    if (ed?.page_count && ed.page_count > 0) return ed.page_count
  }
  const selectedEd = item.selected_cover_url
    ? editions.find(e => e.cover_url?.trim() === item.selected_cover_url?.trim())
    : undefined
  return (
    selectedEd?.page_count ||
    editions.find(e => e.page_count != null && e.page_count > 0)?.page_count ||
    item.book.page_count ||
    0
  )
}

const formatDuration = (pages: number, speed: number) => {
  if (!pages || !speed) return '—'
  const totalHours = Math.round(pages / speed)
  const days = Math.floor(totalHours / 24)
  const hours = totalHours % 24
  if (days > 0) return `${days} j ${hours} h`
  return `${totalHours} h`
}

const getReadingDays = (startDate?: string | null, endDate?: string | null) => {
  if (!startDate || !endDate) return null
  const start = new Date(`${startDate}T12:00:00Z`).getTime()
  const end = new Date(`${endDate}T12:00:00Z`).getTime()
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null
  return Math.round((end - start) / 86_400_000)
}

interface CompletedRead {
  item: StatsUserBook
  endDate: string
  startDate: string | null
  year: number
  month: number
  pages: number
  rating: number | null
}

interface DonutSlice {
  name: string
  count: number
  color: string
}

function StatsDonut({ title, slices }: { title: string; slices: DonutSlice[] }) {
  const [hiddenSlices, setHiddenSlices] = useState<string[]>([])
  const visibleSlices = slices.filter(slice => !hiddenSlices.includes(slice.name))
  const total = visibleSlices.reduce((sum, slice) => sum + slice.count, 0)
  const allTotal = slices.reduce((sum, slice) => sum + slice.count, 0)
  const gradient = visibleSlices.map((slice, index) => {
    const precedingCount = visibleSlices
      .slice(0, index)
      .reduce((sum, precedingSlice) => sum + precedingSlice.count, 0)
    const start = total ? precedingCount / total * 100 : 0
    const end = total ? (precedingCount + slice.count) / total * 100 : 0
    return `${slice.color} ${start}% ${end}%`
  }).join(', ')

  return (
    <section className="stats-donut-card">
      <h3>{title}</h3>
      {slices.length === 0 ? (
        <p className="trope-muted">Aucune donnée disponible pour le moment.</p>
      ) : (
        <div className="stats-donut-content">
          <div
            className="stats-donut"
            style={{ background: gradient ? `conic-gradient(${gradient})` : '#eee8dc' }}
            role="img"
            aria-label={`${title} : ${total} éléments visibles`}
          >
            <span><b>{total}</b><small>éléments</small></span>
          </div>
          <div className="stats-donut-legend">
            {slices.map(slice => {
              const hidden = hiddenSlices.includes(slice.name)
              const percentage = allTotal ? Math.round(slice.count / allTotal * 100) : 0
              return (
                <button
                  key={slice.name}
                  type="button"
                  className={`stats-donut-legend-item ${hidden ? 'hidden' : ''}`}
                  aria-pressed={!hidden}
                  onClick={() => setHiddenSlices(previous => (
                    hidden
                      ? previous.filter(name => name !== slice.name)
                      : [...previous, slice.name]
                  ))}
                >
                  <span className="stats-donut-swatch" style={{ background: slice.color }} />
                  <span className="stats-donut-legend-name">{slice.name}</span>
                  <b>{slice.count} · {percentage}%</b>
                </button>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}

export default function StatsTab({
  items,
  readingSpeed = 40,
  onOpen,
}: {
  items: StatsUserBook[]
  readingSpeed?: number
  onOpen: (item: any) => void
}) {
  const currentYear = new Date().getFullYear()
  const [selectedYear, setSelectedYear] = useState<number>(currentYear)
  const [ratingFilter, setRatingFilter] = useState<number | null>(null)

  const completedReads = useMemo<CompletedRead[]>(() => {
    const reads: CompletedRead[] = []
    for (const item of items) {
      const sessions = item.reading_sessions ?? []
      const datedSessions = sessions.filter(s => Boolean(s.end_date))
      if (datedSessions.length > 0) {
        for (const s of datedSessions) {
          const d = new Date(`${s.end_date}T12:00:00`)
          if (Number.isNaN(d.getTime())) continue
          reads.push({
            item,
            endDate: s.end_date!,
            startDate: s.start_date ?? null,
            year: d.getFullYear(),
            month: d.getMonth(),
            pages: s.pages_read > 0 ? s.pages_read : getPages(item, s.edition_id),
            rating: s.rating ?? item.rating ?? null,
          })
        }
      } else if ((item.status === 'lu' || item.status === 'relu') && item.end_date) {
        const d = new Date(`${item.end_date}T12:00:00`)
        if (!Number.isNaN(d.getTime())) {
          reads.push({
            item,
            endDate: item.end_date,
            startDate: item.start_date ?? null,
            year: d.getFullYear(),
            month: d.getMonth(),
            pages: item.pages_read > 0 ? item.pages_read : getPages(item),
            rating: item.rating ?? null,
          })
        }
      }
    }
    return reads.sort((a, b) => b.endDate.localeCompare(a.endDate))
  }, [items])

  const years = useMemo(() => {
    const set = new Set<number>([currentYear])
    for (const r of completedReads) set.add(r.year)
    return [...set].sort((a, b) => b - a)
  }, [completedReads, currentYear])

  const yearReads = useMemo(
    () => completedReads.filter(r => r.year === selectedYear),
    [completedReads, selectedYear]
  )

  const uniqueReadBooks = useMemo(
    () => items.filter(i => i.status === 'lu' || i.status === 'relu'),
    [items]
  )

  const palBooks = useMemo(
    () => items.filter(i => i.status === 'a_lire'),
    [items]
  )

  const totalPagesReadAll = useMemo(
    () => completedReads.reduce((sum, r) => sum + (r.pages || 0), 0),
    [completedReads]
  )

  const totalPagesPal = useMemo(
    () => palBooks.reduce((sum, i) => sum + getPages(i), 0),
    [palBooks]
  )

  const avgRatingAll = useMemo(() => {
    const rated = uniqueReadBooks.filter(i => i.rating && i.rating > 0)
    if (!rated.length) return null
    return rated.reduce((s, i) => s + (i.rating || 0), 0) / rated.length
  }, [uniqueReadBooks])

  const avgRatingYear = useMemo(() => {
    const rated = yearReads.filter(r => r.rating && r.rating > 0)
    if (!rated.length) return null
    return rated.reduce((s, r) => s + (r.rating || 0), 0) / rated.length
  }, [yearReads])

  const monthlyStats = useMemo(() => {
    const counts = Array(12).fill(0)
    const pages = Array(12).fill(0)
    for (const r of yearReads) {
      counts[r.month]++
      pages[r.month] += r.pages || 0
    }
    return MONTHS.map((label, idx) => ({ label, count: counts[idx], pages: pages[idx] }))
  }, [yearReads])

  const maxMonthCount = Math.max(1, ...monthlyStats.map(m => m.count))
  const bestMonth = useMemo(() => {
    const best = monthlyStats.reduce((acc, cur) => (cur.count > acc.count ? cur : acc), monthlyStats[0])
    return best.count > 0 ? best : null
  }, [monthlyStats])

  const monthsElapsed = selectedYear === currentYear ? new Date().getMonth() + 1 : 12
  const avgBooksPerMonth = yearReads.length / Math.max(1, monthsElapsed)
  const avgPagesPerBook = useMemo(() => {
    const withPages = yearReads.filter(r => r.pages > 0)
    if (!withPages.length) return 0
    return Math.round(withPages.reduce((s, r) => s + r.pages, 0) / withPages.length)
  }, [yearReads])

  const longestRead = useMemo(() => {
    const list = (yearReads.length ? yearReads : completedReads).filter(r => r.pages > 0)
    if (!list.length) return null
    return list.reduce((max, r) => (r.pages > max.pages ? r : max), list[0])
  }, [yearReads, completedReads])

  const shortestRead = useMemo(() => {
    const list = (yearReads.length ? yearReads : completedReads).filter(r => r.pages > 0)
    if (!list.length) return null
    return list.reduce((min, r) => (r.pages < min.pages ? r : min), list[0])
  }, [yearReads, completedReads])

  const statusBreakdown = useMemo(() => {
    const counts = new Map<Status, number>()
    for (const item of items) counts.set(item.status, (counts.get(item.status) || 0) + 1)
    return (Object.keys(STATUS_LABELS) as Status[])
      .map(status => ({ status, label: STATUS_LABELS[status], count: counts.get(status) || 0 }))
      .filter(s => s.count > 0)
  }, [items])

  const formatDonutSlices = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of items) {
      const editions = item.book.editions ?? []
      const selectedCover = item.selected_cover_url?.trim()
      const activeEdition = selectedCover
        ? editions.find(edition => edition.cover_url?.trim() === selectedCover)
        : undefined
      const format = activeEdition?.format?.trim() || item.book.format?.trim() || editions[0]?.format?.trim() || 'Non précisé'
      counts.set(format, (counts.get(format) || 0) + 1)
    }
    return [...counts.entries()]
      .map(([name, count], index) => ({ name, count, color: CHART_COLORS[index % CHART_COLORS.length] }))
      .sort((a, b) => b.count - a.count)
  }, [items])

  const genreDonutSlices = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of items) {
      const genre = item.book.genre?.trim() || 'Non classé'
      counts.set(genre, (counts.get(genre) || 0) + 1)
    }
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1])
    const topGenres = sorted.slice(0, 5).map(([name, count], index) => ({
      name,
      count,
      color: CHART_COLORS[index % CHART_COLORS.length],
    }))
    const otherCount = sorted.slice(5).reduce((sum, [, count]) => sum + count, 0)
    if (otherCount > 0) topGenres.push({
      name: 'Autres',
      count: otherCount,
      color: CHART_COLORS[5],
    })
    return topGenres
  }, [items])

  const ratingDonutSlices = useMemo(() => {
    const counts = [1, 2, 3, 4, 5].map(rating => ({
      name: `${rating} ★`,
      count: uniqueReadBooks.filter(item => item.rating != null && Math.round(item.rating) === rating).length,
      color: CHART_COLORS[rating - 1],
    }))
    return counts.filter(slice => slice.count > 0)
  }, [uniqueReadBooks])

  const averageReadingDays = useMemo(() => {
    const durations = completedReads
      .map(read => getReadingDays(read.startDate, read.endDate))
      .filter((days): days is number => days !== null)
    return durations.length
      ? durations.reduce((sum, days) => sum + days, 0) / durations.length
      : null
  }, [completedReads])

  const seriesBreakdown = useMemo(() => {
    const counts = new Map<string, { read: number; inProgress: number }>()
    for (const item of items) {
      const name = item.book.series_name?.trim()
      if (!name) continue
      const countsForSeries = counts.get(name) || { read: 0, inProgress: 0 }
      if (item.status === 'lu' || item.status === 'relu') countsForSeries.read++
      if (item.status === 'en_cours') countsForSeries.inProgress++
      counts.set(name, countsForSeries)
    }
    return [...counts.entries()]
      .map(([name, count]) => ({ name, ...count }))
      .filter(series => series.read > 0 || series.inProgress > 0)
      .sort((a, b) => b.read + b.inProgress - (a.read + a.inProgress) || b.read - a.read)
      .slice(0, 5)
  }, [items])

  const editionStats = useMemo(() => items.reduce(
    (stats, item) => {
      const editions = item.book.editions ?? []
      if (editions.length) {
        stats.total += editions.length
        stats.sprayed += editions.filter(edition => edition.has_sprayed_edges).length
      } else {
        stats.total++
        if (item.book.has_sprayed_edges) stats.sprayed++
      }
      return stats
    },
    { sprayed: 0, total: 0 },
  ), [items])

  const ownedBooks = useMemo(
    () => items.filter(item => item.possession === 'possede' || item.possession === 'ebook' || item.possession === 'audio'),
    [items],
  )
  const ownedBooksInPal = useMemo(
    () => ownedBooks.filter(item => item.status === 'a_lire').length,
    [ownedBooks],
  )

  const genreBreakdown = useMemo(() => {
    const map = new Map<string, number>()
    for (const item of uniqueReadBooks) {
      const g = item.book.genre?.trim() || 'Non classé'
      map.set(g, (map.get(g) || 0) + 1)
    }
    return [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8)
  }, [uniqueReadBooks])

  const topAuthors = useMemo(() => {
    const map = new Map<string, number>()
    for (const item of uniqueReadBooks) {
      const a = item.book.author?.trim() || 'Auteur inconnu'
      map.set(a, (map.get(a) || 0) + 1)
    }
    return [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6)
  }, [uniqueReadBooks])

  const topPublishers = useMemo(() => {
    const map = new Map<string, { owned: number; read: number }>()
    for (const item of items) {
      const pub = item.book.publisher?.trim() || item.book.editions?.[0]?.publisher?.trim() || ''
      if (!pub) continue
      const entry = map.get(pub) || { owned: 0, read: 0 }
      if (item.possession === 'possede' || item.possession === 'ebook' || item.possession === 'audio') {
        entry.owned++
      }
      if (item.status === 'lu' || item.status === 'relu') {
        entry.read++
      }
      map.set(pub, entry)
    }
    return [...map.entries()]
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.read - a.read || b.owned - a.owned)
      .slice(0, 6)
  }, [items])

  const yearComparison = useMemo(() => {
    return years.map(year => {
      const list = completedReads.filter(r => r.year === year)
      const pages = list.reduce((s, r) => s + (r.pages || 0), 0)
      const rated = list.filter(r => r.rating && r.rating > 0)
      const avg = rated.length ? rated.reduce((s, r) => s + (r.rating || 0), 0) / rated.length : null
      return { year, count: list.length, pages, avg }
    })
  }, [years, completedReads])

  const completionRate = useMemo(() => {
    const ownedPool = items.filter(i => i.possession === 'possede' || i.possession === 'ebook' || i.possession === 'audio')
    if (!ownedPool.length) return 0
    const readFromOwned = ownedPool.filter(i => i.status === 'lu' || i.status === 'relu').length
    return Math.round((readFromOwned / ownedPool.length) * 100)
  }, [items])

  const podiumBooks = useMemo(() => {
    const byStar = new Map<number, StatsUserBook[]>()
    for (let s = 5; s >= 1; s--) byStar.set(s, [])
    for (const item of uniqueReadBooks) {
      const r = item.rating ? Math.round(item.rating) : 0
      if (r >= 1 && r <= 5) byStar.get(r)!.push(item)
    }
    return [5, 4, 3, 2, 1].map(star => ({
      star,
      books: byStar.get(star) || [],
    }))
  }, [uniqueReadBooks])

  return (
    <div className="trope-tab-page">
      <div className="trope-tab-header">
        <div>
          <span className="eyebrow">VOS HABITUDES &amp; RECORDS</span>
          <h1>Statistiques</h1>
          <p>Un aperçu complet de votre parcours de lecture, calculé automatiquement.</p>
        </div>
        <div className="trope-pill-group">
          {years.map(year => (
            <button
              key={year}
              type="button"
              className={`trope-pill ${selectedYear === year ? 'active' : ''}`}
              onClick={() => setSelectedYear(year)}
            >
              {year}
            </button>
          ))}
        </div>
      </div>

      {/* Compteurs globaux */}
      <div className="stats-grid-kpi">
        <div className="trope-card stats-kpi">
          <span className="stat-icon rose"><BookCheck size={17} /></span>
          <span className="stat-label">Lus au total</span>
          <strong>{completedReads.length}</strong>
          <small>{uniqueReadBooks.length} titres uniques</small>
        </div>
        <div className="trope-card stats-kpi">
          <span className="stat-icon sage"><Calendar size={17} /></span>
          <span className="stat-label">Lectures en {selectedYear}</span>
          <strong>{yearReads.length}</strong>
          <small>{avgBooksPerMonth.toFixed(1)} livres / mois</small>
        </div>
        <div className="trope-card stats-kpi">
          <span className="stat-icon rose"><Star size={17} /></span>
          <span className="stat-label">Note moyenne</span>
          <strong>{avgRatingAll ? `${avgRatingAll.toFixed(2)}` : '—'}</strong>
          <small>{avgRatingYear ? `${avgRatingYear.toFixed(2)} en ${selectedYear}` : 'Aucune note cette année'}</small>
        </div>
        <div className="trope-card stats-kpi">
          <span className="stat-icon sage"><Clock3 size={17} /></span>
          <span className="stat-label">Temps de lecture</span>
          <strong>{formatDuration(totalPagesReadAll, readingSpeed)}</strong>
          <small>{totalPagesReadAll.toLocaleString('fr-FR')} pages lues</small>
        </div>
      </div>

      {/* Graphique mensuel */}
      <section className="trope-card" style={{ marginTop: '1rem' }}>
        <div className="stats-card-head">
          <div>
            <span className="eyebrow">RYTHME {selectedYear}</span>
            <h3>Lectures par mois</h3>
          </div>
          {bestMonth && (
            <span className="stats-badge">
              <Flame size={14} /> Meilleur mois : {bestMonth.label} ({bestMonth.count} livre{bestMonth.count > 1 ? 's' : ''})
            </span>
          )}
        </div>
        <div className="stats-bars-chart">
          {monthlyStats.map(m => {
            const pct = Math.round((m.count / maxMonthCount) * 100)
            return (
              <div
                key={m.label}
                className="stats-bar-col"
                data-tooltip={`${m.label} : ${m.count} lecture(s) · ${m.pages} pages`}
                aria-label={`${m.label} : ${m.count} lecture(s), ${m.pages} pages`}
                tabIndex={0}
              >
                <span className="stats-bar-val">{m.count > 0 ? m.count : ''}</span>
                <div className="stats-bar-track">
                  <div className="stats-bar-fill" style={{ height: `${m.count > 0 ? Math.max(8, pct) : 0}%` }} />
                </div>
                <span className="stats-bar-label">{m.label}</span>
              </div>
            )
          })}
        </div>
      </section>

      <section className="trope-card stats-distributions">
        <div className="stats-card-head">
          <div>
            <span className="eyebrow">VOTRE BIBLIOTHÈQUE EN UN COUP D’ŒIL</span>
            <h3>Répartitions</h3>
          </div>
        </div>
        <div className="stats-donut-grid">
          <StatsDonut
            title="Par statut"
            slices={statusBreakdown.map((status, index) => ({
              name: status.label,
              count: status.count,
              color: CHART_COLORS[index % CHART_COLORS.length],
            }))}
          />
          <StatsDonut title="Par format" slices={formatDonutSlices} />
          <StatsDonut title="Par genre" slices={genreDonutSlices} />
          <StatsDonut title="Par note (livres lus)" slices={ratingDonutSlices} />
        </div>
      </section>

      {/* Records & PAL */}
      <div className="stats-two-col">
        <section className="trope-card">
          <span className="eyebrow">RECORDS &amp; MOYENNES</span>
          <h3 style={{ margin: '0.2rem 0 0.9rem' }}>Vos repères</h3>
          <div className="stats-list-rows">
            <div className="stats-list-row">
              <span>Pages moyennes / livre ({selectedYear})</span>
              <b>{avgPagesPerBook || '—'} p.</b>
            </div>
            <div className="stats-list-row">
              <span>Taux de complétion (bibliothèque)</span>
              <b>{completionRate}%</b>
            </div>
            <div className="stats-list-row">
              <span>Pile à lire (PAL)</span>
              <b>{palBooks.length} livres · {totalPagesPal.toLocaleString('fr-FR')} p.</b>
            </div>
            <div className="stats-list-row">
              <span>Temps restant pour la PAL</span>
              <b>{formatDuration(totalPagesPal, readingSpeed)}</b>
            </div>
            {longestRead && (
              <div className="stats-list-row clickable" onClick={() => onOpen(longestRead.item)}>
                <span>Livre le plus long</span>
                <b>{longestRead.item.book.title} ({longestRead.pages} p.)</b>
              </div>
            )}
            {shortestRead && (
              <div className="stats-list-row clickable" onClick={() => onOpen(shortestRead.item)}>
                <span>Livre le plus court</span>
                <b>{shortestRead.item.book.title} ({shortestRead.pages} p.)</b>
              </div>
            )}
          </div>
        </section>

        <section className="trope-card">
          <span className="eyebrow">RÉPARTITION</span>
          <h3 style={{ margin: '0.2rem 0 0.9rem' }}>Par statut</h3>
          <div className="stats-progress-list">
            {statusBreakdown.map(s => {
              const pct = items.length ? Math.round((s.count / items.length) * 100) : 0
              return (
                <div key={s.status} className="stats-progress-item">
                  <div className="stats-progress-head">
                    <span>{s.label}</span>
                    <b>{s.count} ({pct}%)</b>
                  </div>
                  <div className="progress-track"><span style={{ width: `${pct}%` }} /></div>
                </div>
              )
            })}
          </div>
        </section>
      </div>

      <section className="trope-card stats-habits-card">
        <span className="eyebrow">VOS REPÈRES</span>
        <h3>Habitudes &amp; Détails</h3>
        <div className="stats-habits-layout">
          <div className="stats-list-rows">
            <div className="stats-list-row">
              <span>Durée moyenne d’une lecture</span>
              <b>{averageReadingDays === null ? '—' : `${averageReadingDays.toFixed(1)} jours`}</b>
            </div>
            <div className="stats-list-row">
              <span>Éditions avec jaspage</span>
              <b>
                {editionStats.sprayed} / {editionStats.total}
                {' · '}
                {editionStats.total ? Math.round(editionStats.sprayed / editionStats.total * 100) : 0}%
              </b>
            </div>
            <div className="stats-list-row">
              <span>Possédés encore dans la PAL</span>
              <b>
                {ownedBooksInPal} / {ownedBooks.length}
                {' · '}
                {ownedBooks.length ? Math.round(ownedBooksInPal / ownedBooks.length * 100) : 0}%
              </b>
            </div>
          </div>
          <div className="stats-series-list">
            <h4>Sagas les plus lues / en cours</h4>
            {seriesBreakdown.length ? seriesBreakdown.map(series => (
              <div className="stats-series-row" key={series.name}>
                <b>{series.name}</b>
                <span>{series.read} lu{series.read > 1 ? 's' : ''} · {series.inProgress} en cours</span>
              </div>
            )) : <p className="trope-muted">Ajoutez le nom d’une saga à vos livres pour voir ce classement.</p>}
          </div>
        </div>
      </section>

      {/* Genres, Auteurs & Éditeurs */}
      <div className="stats-two-col">
        <section className="trope-card">
          <span className="eyebrow">TOP GENRES LUS</span>
          <h3 style={{ margin: '0.2rem 0 0.9rem' }}>Vos univers favoris</h3>
          {genreBreakdown.length === 0 ? (
            <p className="trope-muted">Terminez quelques livres avec un genre renseigné pour voir ce classement.</p>
          ) : (
            <div className="stats-progress-list">
              {genreBreakdown.map(g => {
                const max = genreBreakdown[0].count || 1
                const pct = Math.round((g.count / max) * 100)
                return (
                  <div key={g.name} className="stats-progress-item">
                    <div className="stats-progress-head">
                      <span>{g.name}</span>
                      <b>{g.count}</b>
                    </div>
                    <div className="progress-track"><span style={{ width: `${pct}%` }} /></div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        <section className="trope-card">
          <span className="eyebrow">TOP AUTEURS &amp; ÉDITEURS</span>
          <h3 style={{ margin: '0.2rem 0 0.9rem' }}>Vos plumes &amp; maisons</h3>
          {topAuthors.length > 0 && (
            <div className="stats-list-rows" style={{ marginBottom: '1rem' }}>
              {topAuthors.map(a => (
                <div key={a.name} className="stats-list-row">
                  <span><Award size={13} style={{ verticalAlign: '-2px', marginRight: '6px' }} />{a.name}</span>
                  <b>{a.count} lu{a.count > 1 ? 's' : ''}</b>
                </div>
              ))}
            </div>
          )}
          {topPublishers.length > 0 && (
            <>
              <span className="eyebrow" style={{ display: 'block', marginBottom: '0.5rem' }}>Maisons d’édition (lus / possédés)</span>
              <div className="stats-list-rows">
                {topPublishers.map(p => (
                  <div key={p.name} className="stats-list-row">
                    <span>{p.name}</span>
                    <b>{p.read} / {p.owned}</b>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Comparatif multi-années */}
      {yearComparison.length > 0 && (
        <section className="trope-card" style={{ marginTop: '1rem' }}>
          <div className="stats-card-head">
            <div>
              <span className="eyebrow"><TrendingUp size={13} /> HISTORIQUE</span>
              <h3>Comparatif par année</h3>
            </div>
          </div>
          <div className="table-wrap" style={{ marginTop: '0.5rem' }}>
            <table>
              <thead>
                <tr>
                  <th>Année</th>
                  <th>Lectures</th>
                  <th>Pages lues</th>
                  <th>Note moyenne</th>
                </tr>
              </thead>
              <tbody>
                {yearComparison.map(y => (
                  <tr key={y.year} onClick={() => setSelectedYear(y.year)} style={{ cursor: 'pointer' }}>
                    <td><b>{y.year}</b></td>
                    <td>{y.count}</td>
                    <td>{y.pages.toLocaleString('fr-FR')}</td>
                    <td>{y.avg ? `${y.avg.toFixed(2)} ★` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Podium visuel par note */}
      <section className="trope-card" style={{ marginTop: '1rem' }}>
        <div className="stats-card-head">
          <div>
            <span className="eyebrow"><Trophy size={13} /> PODIUM</span>
            <h3>Vos livres par note</h3>
          </div>
        </div>
        <div className="trope-pill-group" style={{ marginBottom: '1rem' }}>
          {podiumBooks.map(p => (
            <button
              key={p.star}
              type="button"
              className={`trope-pill ${ratingFilter === p.star ? 'active' : ''}`}
              onClick={() => setRatingFilter(ratingFilter === p.star ? null : p.star)}
            >
              {p.star} ★ ({p.books.length})
            </button>
          ))}
        </div>
        <div className="stats-podium-grid">
          {podiumBooks
            .filter(p => ratingFilter === null || p.star === ratingFilter)
            .filter(p => p.books.length > 0)
            .flatMap(p => p.books.map(book => ({ ...book, star: p.star })))
            .slice(0, ratingFilter ? 40 : 12)
            .map(entry => {
              const cover = getCover(entry)
              return (
                <button key={entry.id} type="button" className="stats-podium-card" onClick={() => onOpen(entry)}>
                  <span className="stats-podium-cover">
                    <BookOpen size={16} />
                    {cover && <img src={cover} alt="" onError={e => { e.currentTarget.style.display = 'none' }} />}
                  </span>
                  <b>{entry.book.title}</b>
                  <small>{'★'.repeat(entry.star)}</small>
                </button>
              )
            })}
        </div>
      </section>
    </div>
  )
}
