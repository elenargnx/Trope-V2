import { useMemo, useState } from 'react'
import {
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
} from 'lucide-react'

type CalendarBook = {
  id: string
  title: string
  author?: string | null
  cover_url?: string | null
}

type CalendarSession = {
  id: string
  start_date?: string | null
  end_date?: string | null
  pages_read?: number
  rating?: number | null
}

export type CalendarUserBook = {
  id: string
  book: CalendarBook
  status: string
  start_date?: string | null
  end_date?: string | null
  purchase_date?: string | null
  selected_cover_url?: string | null
  reading_sessions?: CalendarSession[]
}

type CalendarTabProps = {
  items: CalendarUserBook[]
  onOpen: (item: any) => void
}

type ReadingSpan = {
  key: string
  item: CalendarUserBook
  start: string
  end: string
  isReread: boolean
}

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim']
const MONTHS_SHORT = [
  'Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin',
  'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc',
]

const toIsoDate = (date: Date) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const formatFrDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return y && m && d ? `${d}/${m}/${y}` : iso
}

const getDisplayCover = (item: CalendarUserBook) =>
  item.selected_cover_url || item.book.cover_url || null

export function CalendarTab({ items, onOpen }: CalendarTabProps) {
  const today = useMemo(() => new Date(), [])
  const todayIso = toIsoDate(today)

  const [viewYear, setViewYear] = useState(today.getFullYear())
  const [viewMonth, setViewMonth] = useState(today.getMonth())
  const [selectedDay, setSelectedDay] = useState<string>(todayIso)

  // Extraction de toutes les sessions de lecture (avec fallback si pas de reading_sessions)
  const readingSpans = useMemo<ReadingSpan[]>(() => {
    const spans: ReadingSpan[] = []
    items.forEach(item => {
      const sessions = item.reading_sessions ?? []
      if (sessions.length > 0) {
        sessions.forEach((s, idx) => {
          const start = s.start_date || s.end_date
          const end = s.end_date || (s.start_date ? todayIso : null)
          if (!start || !end) return
          spans.push({
            key: `${item.id}-${s.id}`,
            item,
            start: start <= end ? start : end,
            end: end >= start ? end : start,
            isReread: idx > 0,
          })
        })
      } else if (item.start_date || item.end_date) {
        const start = item.start_date || item.end_date!
        const end = item.end_date || todayIso
        spans.push({
          key: `${item.id}-main`,
          item,
          start: start <= end ? start : end,
          end: end >= start ? end : start,
          isReread: item.status === 'relu',
        })
      }
    })
    return spans
  }, [items, todayIso])

  // Achats par date (YYYY-MM-DD)
  const purchasesByDate = useMemo(() => {
    const map = new Map<string, CalendarUserBook[]>()
    items.forEach(item => {
      if (!item.purchase_date) return
      const d = item.purchase_date.slice(0, 10)
      const list = map.get(d) ?? []
      list.push(item)
      map.set(d, list)
    })
    return map
  }, [items])

  // Construction de la grille mensuelle (lundi → dimanche)
  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1)
    const startWeekday = (firstOfMonth.getDay() + 6) % 7
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = []

    // Jours du mois précédent
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth, -i)
      cells.push({ iso: toIsoDate(d), day: d.getDate(), inMonth: false })
    }
    // Jours du mois affiché
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day)
      cells.push({ iso: toIsoDate(d), day, inMonth: true })
    }
    // Compléter la dernière semaine
    while (cells.length % 7 !== 0) {
      const last = cells[cells.length - 1]
      const next = new Date(`${last.iso}T12:00:00`)
      next.setDate(next.getDate() + 1)
      cells.push({ iso: toIsoDate(next), day: next.getDate(), inMonth: false })
    }
    return cells
  }, [viewYear, viewMonth])

  // Navigation mois par mois
  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear(y => y - 1)
      setViewMonth(11)
    } else {
      setViewMonth(m => m - 1)
    }
  }

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear(y => y + 1)
      setViewMonth(0)
    } else {
      setViewMonth(m => m + 1)
    }
  }

  const goToday = () => {
    setViewYear(today.getFullYear())
    setViewMonth(today.getMonth())
    setSelectedDay(todayIso)
  }

  // Statistiques du mois affiché et de l'année affichée
  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`
  const yearPrefix = `${viewYear}-`

  const stats = useMemo(() => {
    const purchasesThisMonth = items.filter(
      i => i.purchase_date?.startsWith(monthPrefix)
    ).length
    const purchasesThisYear = items.filter(
      i => i.purchase_date?.startsWith(yearPrefix)
    ).length

    const finishedThisMonth = readingSpans.filter(
      s => s.end.startsWith(monthPrefix) && s.item.status !== 'en_cours'
    ).length
    const finishedThisYear = readingSpans.filter(
      s => s.end.startsWith(yearPrefix) && s.item.status !== 'en_cours'
    ).length

    const monthlySeries = Array.from({ length: 12 }, (_, m) => {
      const prefix = `${viewYear}-${String(m + 1).padStart(2, '0')}`
      const reads = readingSpans.filter(
        s => s.end.startsWith(prefix) && s.item.status !== 'en_cours'
      ).length
      const purchases = items.filter(
        i => i.purchase_date?.startsWith(prefix)
      ).length
      return { month: MONTHS_SHORT[m], reads, purchases }
    })

    const maxVal = Math.max(
      1,
      ...monthlySeries.map(d => Math.max(d.reads, d.purchases))
    )

    return {
      purchasesThisMonth,
      purchasesThisYear,
      finishedThisMonth,
      finishedThisYear,
      monthlySeries,
      maxVal,
    }
  }, [items, readingSpans, monthPrefix, yearPrefix, viewYear])

  // Détails du jour sélectionné
  const selectedDayReads = useMemo(
    () => readingSpans.filter(s => selectedDay >= s.start && selectedDay <= s.end),
    [readingSpans, selectedDay]
  )
  const selectedDayPurchases = purchasesByDate.get(selectedDay) ?? []

  const monthLabel = new Intl.DateTimeFormat('fr-FR', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(viewYear, viewMonth, 1))

  const selectedDayLabel = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${selectedDay}T12:00:00`))

  return (
    <div className="tab-page calendar-tab">
      <div className="tab-header">
        <div>
          <span className="eyebrow">AU FIL DES SAISONS</span>
          <h1>Calendrier</h1>
        </div>
        <div className="cal-nav">
          <button
            type="button"
            className="cal-nav-btn"
            onClick={goPrevMonth}
            aria-label="Mois précédent"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="cal-month-label">{monthLabel}</span>
          <button
            type="button"
            className="cal-nav-btn"
            onClick={goNextMonth}
            aria-label="Mois suivant"
          >
            <ChevronRight size={18} />
          </button>
          <button type="button" className="cal-today-btn" onClick={goToday}>
            Aujourd’hui
          </button>
        </div>
      </div>

      {/* Compteurs */}
      <section className="cal-stats-grid">
        <div className="cal-stat-card">
          <span className="cal-stat-icon sage">
            <BookOpen size={17} />
          </span>
          <div>
            <strong>{stats.finishedThisMonth}</strong>
            <span>Lectures ce mois</span>
          </div>
        </div>
        <div className="cal-stat-card">
          <span className="cal-stat-icon rose">
            <ShoppingBag size={17} />
          </span>
          <div>
            <strong>{stats.purchasesThisMonth}</strong>
            <span>Achats ce mois</span>
          </div>
        </div>
        <div className="cal-stat-card">
          <span className="cal-stat-icon blue">
            <CalendarDays size={17} />
          </span>
          <div>
            <strong>{stats.finishedThisYear}</strong>
            <span>Lectures en {viewYear}</span>
          </div>
        </div>
        <div className="cal-stat-card">
          <span className="cal-stat-icon blush">
            <ShoppingBag size={17} />
          </span>
          <div>
            <strong>{stats.purchasesThisYear}</strong>
            <span>Achats en {viewYear}</span>
          </div>
        </div>
      </section>

      {/* Grille du calendrier + panneau du jour */}
      <div className="cal-main-layout">
        <section className="cal-grid-card">
          <div className="cal-weekdays">
            {WEEKDAYS.map(day => (
              <span key={day}>{day}</span>
            ))}
          </div>
          <div className="cal-days">
            {calendarDays.map(cell => {
              const activeSpans = readingSpans.filter(
                s => cell.iso >= s.start && cell.iso <= s.end
              )
              const purchases = purchasesByDate.get(cell.iso) ?? []
              const isToday = cell.iso === todayIso
              const isSelected = cell.iso === selectedDay

              return (
                <button
                  type="button"
                  key={cell.iso}
                  onClick={() => setSelectedDay(cell.iso)}
                  className={[
                    'cal-cell',
                    !cell.inMonth ? 'out-month' : '',
                    isToday ? 'is-today' : '',
                    isSelected ? 'is-selected' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <span className="cal-cell-head">
                    <span className="cal-day-num">{cell.day}</span>
                    {purchases.length > 0 && (
                      <span
                        className="cal-purchase-dot"
                        title={`${purchases.length} achat${purchases.length > 1 ? 's' : ''}`}
                      >
                        <ShoppingBag size={10} />
                      </span>
                    )}
                  </span>
                  <span className="cal-bars">
                    {activeSpans.slice(0, 3).map(span => {
                      const isStart = cell.iso === span.start
                      const isEnd = cell.iso === span.end
                      return (
                        <span
                          key={span.key}
                          className={[
                            'cal-bar',
                            span.isReread ? 'reread' : '',
                            isStart ? 'start' : '',
                            isEnd ? 'end' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          title={span.item.book.title}
                        >
                          {isStart ? span.item.book.title : '\u00A0'}
                        </span>
                      )
                    })}
                    {activeSpans.length > 3 && (
                      <span className="cal-more">+{activeSpans.length - 3}</span>
                    )}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="cal-legend">
            <span><i className="leg-dot read" /> Lecture</span>
            <span><i className="leg-dot reread" /> Relecture</span>
            <span><i className="leg-dot purchase" /> Achat</span>
          </div>
        </section>

        <aside className="cal-day-panel">
          <span className="eyebrow">DÉTAIL DU JOUR</span>
          <h3>{selectedDayLabel}</h3>

          <div className="cal-panel-section">
            <h4><BookOpen size={15} /> Lectures ({selectedDayReads.length})</h4>
            {selectedDayReads.length === 0 ? (
              <p className="cal-empty">Aucune lecture enregistrée ce jour.</p>
            ) : (
              selectedDayReads.map(span => {
                const cover = getDisplayCover(span.item)
                return (
                  <button
                    type="button"
                    key={span.key}
                    className="cal-item-row"
                    onClick={() => onOpen(span.item)}
                  >
                    <span className="cal-item-cover">
                      {cover ? <img src={cover} alt="" /> : <BookOpen size={14} />}
                    </span>
                    <span className="cal-item-info">
                      <b>{span.item.book.title}</b>
                      <small>
                        {span.isReread ? 'Relecture · ' : ''}
                        {formatFrDate(span.start)} → {formatFrDate(span.end)}
                      </small>
                    </span>
                  </button>
                )
              })
            )}
          </div>

          <div className="cal-panel-section">
            <h4><ShoppingBag size={15} /> Achats ({selectedDayPurchases.length})</h4>
            {selectedDayPurchases.length === 0 ? (
              <p className="cal-empty">Aucun achat enregistré ce jour.</p>
            ) : (
              selectedDayPurchases.map(item => {
                const cover = getDisplayCover(item)
                return (
                  <button
                    type="button"
                    key={item.id}
                    className="cal-item-row"
                    onClick={() => onOpen(item)}
                  >
                    <span className="cal-item-cover">
                      {cover ? <img src={cover} alt="" /> : <BookOpen size={14} />}
                    </span>
                    <span className="cal-item-info">
                      <b>{item.book.title}</b>
                      <small>{item.book.author || 'Auteur inconnu'}</small>
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </aside>
      </div>

      {/* Graphique comparatif annuel : Achats vs Lectures */}
      <section className="cal-chart-card">
        <div className="cal-chart-head">
          <div>
            <span className="eyebrow">BILAN {viewYear}</span>
            <h2>Achats vs Lectures</h2>
          </div>
          <div className="cal-legend">
            <span><i className="leg-dot read" /> Lectures</span>
            <span><i className="leg-dot purchase" /> Achats</span>
          </div>
        </div>
        <div className="cal-bar-chart">
          {stats.monthlySeries.map(d => (
            <div className="cal-chart-col" key={d.month}>
              <div className="cal-chart-bars">
                <div
                  className="cal-col-bar reads"
                  style={{ height: `${Math.round((d.reads / stats.maxVal) * 100)}%` }}
                  title={`${d.month} : ${d.reads} lecture(s)`}
                >
                  {d.reads > 0 && <span>{d.reads}</span>}
                </div>
                <div
                  className="cal-col-bar purchases"
                  style={{ height: `${Math.round((d.purchases / stats.maxVal) * 100)}%` }}
                  title={`${d.month} : ${d.purchases} achat(s)`}
                >
                  {d.purchases > 0 && <span>{d.purchases}</span>}
                </div>
              </div>
              <span className="cal-chart-label">{d.month}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
