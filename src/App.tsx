import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { createClient, type Session } from '@supabase/supabase-js'
import {
  ArrowLeft, BookCheck, BookOpen, CalendarDays, Camera, ChartNoAxesColumnIncreasing,
  Check, ChevronDown, ChevronRight, Clock3, Filter, Home, LayoutGrid, Library,
  List, LoaderCircle, LogOut, PenLine, Plus, RotateCcw, Search, Settings, Shuffle,
  SlidersHorizontal, Sparkles, Star, Table2, Trophy, Upload, UserRound, Users, X,
} from 'lucide-react'
import { CalendarTab } from './CalendarTab'
import ChallengeTab from './ChallengeTab'
import StatsTab from './StatsTab'
import FriendsTab from './FriendsTab'
import './App.css'
import './auth-mobile.css'
import './dashboard-actions.css'
import './book-search-results.css'
import './library-display.css'
import './book-detail-edit.css'
import './tabs.css'

type Status = 'wishlist' | 'en_commande' | 'commande' | 'a_lire' | 'en_cours' | 'lu' | 'relu'
type Possession = 'possede' | 'vendu' | 'desire' | 'ebook' | 'audio' | 'commande'
type RefItem = { id: string; name: string }
type BookEdition = {
  id: string
  book_id: string
  name?: string | null
  ean?: string | null
  page_count?: number | null
  format?: string | null
  format_id?: string | null
  publisher?: string | null
  publisher_id?: string | null
  cover_url?: string | null
  has_sprayed_edges?: boolean | null
  created_at?: string
}
type ReadingSession = {
  id: string
  user_book_id: string
  edition_id?: string | null
  start_date?: string | null
  end_date?: string | null
  pages_read: number
  format?: string | null
  rating?: number | null
  comments?: string | null
  created_at?: string
}
type Book = {
  id: string; ean?: string | null; title: string; series_name?: string | null
  series_position?: number | null; cover_url?: string | null; author?: string | null
  author_id?: string | null; publisher?: string | null; publisher_id?: string | null
  genre?: string | null; genre_id?: string | null; page_count?: number | null
  format?: string | null; format_id?: string | null; has_sprayed_edges?: boolean | null
  synopsis?: string | null; created_by?: string | null
  editions?: BookEdition[]
}
type UserBook = {
  id: string; user_id?: string; book_id?: string; book: Book; possession: Possession
  status: Status; pages_read: number; start_date?: string | null; end_date?: string | null
  purchase_date?: string | null; rating?: number | null; comments?: string | null
  selected_cover_url?: string | null
  reading_sessions?: ReadingSession[]
}
type Profile = {
  id?: string
  first_name: string
  last_name?: string | null
  username?: string | null
  avatar_url?: string | null
  annual_goal: number
  reading_speed_pages_per_hour: number
  share_readings?: boolean
  share_stats?: boolean
}
type View = 'home' | 'library' | 'challenge' | 'calendar' | 'stats' | 'friends' | 'settings'
type DisplayMode = 'grid' | 'cards' | 'table'
type EditableBookFields = Pick<Book, 'title' | 'author' | 'ean' | 'publisher' | 'page_count' | 'format' | 'has_sprayed_edges' | 'genre' | 'series_name' | 'series_position' | 'synopsis' | 'cover_url'>
type UserBookPatch = Partial<Omit<UserBook, 'book'>> & { book?: Partial<EditableBookFields> }

const DEFAULT_FORMAT_OPTIONS = [
  'Broché',
  'Poche',
  'Relié',
  'Grand format',
  'E-book',
  'Audio',
  'Collectible / Jaspage',
]

const BOOK_SELECT = `
  id, ean, title, series_name, series_position, cover_url,
  has_sprayed_edges, synopsis, created_by,
  author_id, genre_id, format_id, publisher_id,
  author_ref:authors(name),
  genre_ref:genres(name),
  format_ref:formats(name),
  publisher_ref:publishers(name),
  editions:book_editions(
    id, book_id, name, ean, page_count, cover_url, has_sprayed_edges, created_at,
    format_id, publisher_id,
    format_ref:formats(name),
    publisher_ref:publishers(name)
  )
`

const EDITION_SELECT = 'id, book_id, name, ean, page_count, cover_url, has_sprayed_edges, created_at, format_id, publisher_id, format_ref:formats(name), publisher_ref:publishers(name)'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null

const refName = (ref: unknown): string | null => {
  if (!ref) return null
  if (Array.isArray(ref)) return (ref[0] as { name?: string } | undefined)?.name ?? null
  return (ref as { name?: string }).name ?? null
}

const mapEditionFromDb = (raw: any): BookEdition => ({
  id: raw.id,
  book_id: raw.book_id,
  name: raw.name ?? null,
  ean: raw.ean ?? null,
  page_count: raw.page_count ?? null,
  format_id: raw.format_id ?? null,
  format: refName(raw.format_ref) ?? raw.format ?? null,
  publisher_id: raw.publisher_id ?? null,
  publisher: refName(raw.publisher_ref) ?? raw.publisher ?? null,
  cover_url: raw.cover_url ?? null,
  has_sprayed_edges: Boolean(raw.has_sprayed_edges),
  created_at: raw.created_at,
})

const mapBookFromDb = (raw: any): Book => ({
  id: raw.id,
  ean: raw.ean ?? null,
  title: raw.title ?? '',
  series_name: raw.series_name ?? null,
  series_position: raw.series_position ?? null,
  cover_url: raw.cover_url ?? null,
  page_count: raw.page_count ?? null,
  has_sprayed_edges: Boolean(raw.has_sprayed_edges),
  synopsis: raw.synopsis ?? null,
  created_by: raw.created_by ?? null,
  author_id: raw.author_id ?? null,
  author: refName(raw.author_ref) ?? raw.author ?? null,
  genre_id: raw.genre_id ?? null,
  genre: refName(raw.genre_ref) ?? raw.genre ?? null,
  format_id: raw.format_id ?? null,
  format: refName(raw.format_ref) ?? raw.format ?? null,
  publisher_id: raw.publisher_id ?? null,
  publisher: refName(raw.publisher_ref) ?? raw.publisher ?? null,
  editions: (raw.editions ?? []).map(mapEditionFromDb),
})

const getEditionLabel = (ed: BookEdition) => {
  const details = [
    ed.format,
    ed.publisher,
    ed.page_count ? `${ed.page_count} p.` : null,
    ed.has_sprayed_edges ? 'Jaspage' : null,
    ed.ean,
  ].filter(Boolean).join(' · ')
  return ed.name?.trim()
    ? `${ed.name.trim()}${details ? ` (${details})` : ''}`
    : (details || 'Édition sans nom')
}

const sortSessions = (sessions?: ReadingSession[]) =>
  [...(sessions ?? [])].sort((a, b) => {
    const da = a.start_date || a.end_date || a.created_at || ''
    const db = b.start_date || b.end_date || b.created_at || ''
    return da.localeCompare(db)
  })

const getBookTotalPages = (item: UserBook): number => {
  const editions = item.book.editions ?? []

  // 1. Priorité à l'édition actuellement choisie (clic sur une couverture / édition)
  const selectedEdition = item.selected_cover_url
    ? editions.find(e => e.cover_url?.trim() === item.selected_cover_url?.trim())
    : undefined

  // 2. Sinon, l'édition sélectionnée dans la dernière session de lecture
  const sessions = sortSessions(item.reading_sessions)
  const activeEditionId = sessions[sessions.length - 1]?.edition_id
  const activeEdition = activeEditionId
    ? editions.find(e => e.id === activeEditionId)
    : undefined

  // 3. Sinon, la première édition ayant un nombre de pages renseigné
  return (
    selectedEdition?.page_count
    ?? activeEdition?.page_count
    ?? editions.find(e => e.page_count != null && e.page_count > 0)?.page_count
    ?? 0
  )
}

const normalizeMatchText = (text?: string | null) =>
  (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, "'")
    .replace(/\s+/g, ' ')
    .trim()

const getBookDisplayCover = (item: UserBook) =>
  item.selected_cover_url
  || item.book.cover_url
  || item.book.editions?.find(e => Boolean(e.cover_url))?.cover_url
  || null

const getAvailableCovers = (book: Book): Array<{ url: string; label: string }> => {
  const seen = new Set<string>()
  const covers: Array<{ url: string; label: string }> = []
  const add = (url?: string | null, label?: string) => {
    const clean = url?.trim()
    if (!clean || seen.has(clean)) return
    seen.add(clean)
    covers.push({ url: clean, label: label || 'Édition' })
  }
  add(book.cover_url, [book.format || 'Défaut', book.publisher].filter(Boolean).join(' · '))
  for (const ed of book.editions ?? []) {
    const fallbackLabel = [ed.format || 'Édition', ed.publisher, ed.page_count ? `${ed.page_count} p.` : null, ed.has_sprayed_edges ? 'Jaspage' : null].filter(Boolean).join(' · ')
    add(ed.cover_url, ed.name?.trim() || fallbackLabel)
  }
  return covers
}

const demoBooks: UserBook[] = [
  { id: 'd1', book: { id: 'b1', title: 'La vie invisible d’Addie LaRue', author: 'V. E. Schwab', cover_url: 'https://covers.openlibrary.org/b/isbn/9782290256915-L.jpg', page_count: 696, genre: 'Fantasy', publisher: 'J’ai lu', format: 'Broché', has_sprayed_edges: true, ean: '9782290256915', synopsis: 'Une jeune femme conclut un pacte qui la condamne à être oubliée de tous.', editions: [{ id: 'e1', book_id: 'b1', name: 'Broché jaspage', ean: '9782290256915', page_count: 696, format: 'Broché', publisher: 'J’ai lu', cover_url: 'https://covers.openlibrary.org/b/isbn/9782290256915-L.jpg', has_sprayed_edges: true }] }, possession: 'possede', status: 'en_cours', pages_read: 412, start_date: '2026-12-12', rating: null, comments: '', reading_sessions: [{ id: 's1', user_book_id: 'd1', edition_id: 'e1', start_date: '2026-12-12', end_date: null, pages_read: 412, format: 'Broché' }] },
  { id: 'd2', book: { id: 'b2', title: 'Les heures fragiles', author: 'Virginie Grimaldi', cover_url: 'https://covers.openlibrary.org/b/isbn/9782253253111-L.jpg', page_count: 336, genre: 'Roman contemporain', publisher: 'Le Livre de Poche', format: 'Poche', ean: '9782253253111', editions: [] }, possession: 'possede', status: 'a_lire', pages_read: 0, reading_sessions: [] },
  { id: 'd3', book: { id: 'b3', title: 'La bibliothèque des rêves secrets', author: 'Michiko Aoyama', cover_url: 'https://covers.openlibrary.org/b/isbn/9782266333461-L.jpg', page_count: 288, genre: 'Littérature japonaise', publisher: 'J’ai lu', format: 'Poche', ean: '9782266333461', editions: [] }, possession: 'ebook', status: 'a_lire', pages_read: 0, reading_sessions: [] },
  { id: 'd4', book: { id: 'b4', title: 'Le chant d’Achille', author: 'Madeline Miller', cover_url: 'https://covers.openlibrary.org/b/isbn/9782264070172-L.jpg', page_count: 480, genre: 'Fantasy', publisher: 'Pocket', format: 'Poche', ean: '9782264070172', editions: [] }, possession: 'possede', status: 'a_lire', pages_read: 0, reading_sessions: [] },
  { id: 'd5', book: { id: 'b5', title: 'Changer l’eau des fleurs', author: 'Valérie Perrin', cover_url: 'https://covers.openlibrary.org/b/isbn/9782253238029-L.jpg', page_count: 672, genre: 'Roman contemporain', publisher: 'Le Livre de Poche', format: 'Poche', ean: '9782253238029', editions: [] }, possession: 'possede', status: 'lu', pages_read: 672, end_date: '2026-11-18', rating: 5, reading_sessions: [{ id: 's5', user_book_id: 'd5', start_date: '2026-11-05', end_date: '2026-11-18', pages_read: 672, format: 'Poche', rating: 5 }] },
  { id: 'd6', book: { id: 'b6', title: 'Pachinko', author: 'Min Jin Lee', cover_url: 'https://covers.openlibrary.org/b/isbn/9782330146450-L.jpg', page_count: 624, genre: 'Littérature étrangère', publisher: 'Charleston', format: 'Broché', ean: '9782330146450', editions: [] }, possession: 'possede', status: 'lu', pages_read: 624, end_date: '2026-10-03', rating: 4, reading_sessions: [{ id: 's6', user_book_id: 'd6', start_date: '2026-09-20', end_date: '2026-10-03', pages_read: 624, format: 'Broché', rating: 4 }] },
  { id: 'd7', book: { id: 'b7', title: 'L’ombre du vent', author: 'Carlos Ruiz Zafón', cover_url: 'https://covers.openlibrary.org/b/isbn/9782290019849-L.jpg', page_count: 640, genre: 'Roman', publisher: 'Pocket', format: 'Poche', ean: '9782290019849', editions: [] }, possession: 'possede', status: 'relu', pages_read: 640, end_date: '2026-08-12', rating: 3, reading_sessions: [
    { id: 's7a', user_book_id: 'd7', start_date: '2024-03-01', end_date: '2024-03-14', pages_read: 640, format: 'Poche', rating: 4 },
    { id: 's7b', user_book_id: 'd7', start_date: '2026-08-01', end_date: '2026-08-12', pages_read: 640, format: 'Audio', rating: 3 },
  ] },
  { id: 'd8', book: { id: 'b8', title: 'La délicatesse', author: 'David Foenkinos', cover_url: 'https://covers.openlibrary.org/b/isbn/9782070446447-L.jpg', page_count: 208, genre: 'Roman', publisher: 'Folio', format: 'Poche', ean: '9782070446447', editions: [] }, possession: 'possede', status: 'lu', pages_read: 208, end_date: '2026-06-20', rating: 2, reading_sessions: [{ id: 's8', user_book_id: 'd8', start_date: '2026-06-15', end_date: '2026-06-20', pages_read: 208, format: 'Poche', rating: 2 }] },
]

const statusLabel: Record<Status, string> = {
  wishlist: 'Wishlist (aucun statut)',
  en_commande: 'En commande',
  commande: 'Commandé',
  a_lire: 'À lire',
  en_cours: 'En cours',
  lu: 'Lu',
  relu: 'Relu',
}
const possessionLabel: Record<Possession, string> = {
  possede: 'Possédé',
  vendu: 'Vendu',
  desire: 'Envie',
  commande: 'Commandé',
  ebook: 'E-book',
  audio: 'Audio',
}
const tableStatusLabel: Record<Status, string> = {
  wishlist: 'Wishlist',
  en_commande: 'En commande',
  commande: 'Commandé',
  a_lire: 'Pile à lire',
  en_cours: 'En cours',
  lu: 'Terminé',
  relu: 'Relu',
}
const possessionShortLabel: Record<Possession, string> = {
  possede: 'possédé',
  vendu: 'vendu',
  desire: 'désiré',
  commande: 'commandé',
  ebook: 'ebook',
  audio: 'audio',
}
const today = new Date()
const dateToday = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(today)
const dateValue = (value?: string | null) => value ? new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
const readDateLabel = (startDate?: string | null, endDate?: string | null) => {
  if (!endDate) return 'Date inconnue'
  const end = new Date(`${endDate}T12:00:00`)
  if (Number.isNaN(end.getTime())) return 'Date inconnue'
  const endLabel = end.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
  if (!startDate) return endLabel
  const start = new Date(`${startDate}T12:00:00`)
  if (Number.isNaN(start.getTime())) return endLabel
  const sameYear = start.getFullYear() === end.getFullYear()
  const startLabel = start.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
  return `${startLabel} – ${endLabel}`
}
const dateNumeric = (value?: string | null) => value ? new Date(`${value}T12:00:00`).toLocaleDateString('fr-FR') : '—'
const hoursLabel = (pages: number, speed: number) => {
  if (!pages || !speed) return '—'
  const hours = pages / speed
  return hours < 1 ? `${Math.max(1, Math.round(hours * 60))} min` : `${Math.floor(hours)} h${Math.round((hours % 1) * 60) ? ` ${Math.round((hours % 1) * 60)} min` : ''}`
}

const formatBookHeading = (book: Book) => {
  const parts: string[] = []
  if (book.series_name?.trim()) parts.push(book.series_name.trim())
  const numberAndTitle = [
    book.series_position != null ? String(book.series_position) : '',
    book.title.trim(),
  ].filter(Boolean).join(' ')
  parts.push(numberAndTitle)
  return parts.join(' - ')
}

const normalizeHeader = (text: string) =>
  text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '')

const parseCsvRows = (text: string): string[][] => {
  const firstLine = text.split(/\r?\n/)[0] || ''
  const delimiter = (firstLine.match(/;/g)?.length || 0) > (firstLine.match(/,/g)?.length || 0) ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++ }
      else if (ch === '"') inQuotes = false
      else field += ch
    } else {
      if (ch === '"') inQuotes = true
      else if (ch === delimiter) { row.push(field.trim()); field = '' }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++
        row.push(field.trim())
        if (row.some(cell => cell !== '')) rows.push(row)
        row = []; field = ''
      } else field += ch
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field.trim())
    if (row.some(cell => cell !== '')) rows.push(row)
  }
  return rows
}

const parseCsvDate = (raw?: string): string | null => {
  if (!raw) return null
  const value = raw.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const frMatch = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)
  if (frMatch) return `${frMatch[3]}-${frMatch[2].padStart(2, '0')}-${frMatch[1].padStart(2, '0')}`
  return null
}

const parseCsvNumber = (raw?: string): number | null => {
  if (!raw) return null
  const cleaned = raw.replace(/[^\d.,-]/g, '').replace(',', '.')
  const num = Number(cleaned)
  return Number.isFinite(num) ? num : null
}

const parseCsvBoolean = (raw?: string): boolean => {
  const value = normalizeHeader(raw || '')
  return value === 'oui' || value === 'true' || value === '1' || value === 'x' || value === 'jaspage'
}

const parseCsvStatus = (raw?: string, possession?: Possession): Status => {
  const value = normalizeHeader(raw || '')
  if (value.includes('wish') || value.includes('envie') || value.includes('aucun')) return 'wishlist'
  if (value.includes('encommande')) return 'en_commande'
  if (value.includes('commande')) return 'commande'
  if (value.includes('relu')) return 'relu'
  if (value.includes('cours')) return 'en_cours'
  if (value === 'lu' || value.includes('termin')) return 'lu'
  if (!value && possession === 'desire') return 'wishlist'
  if (!value && possession === 'commande') return 'commande'
  return 'a_lire'
}

const parseCsvPossession = (raw?: string): Possession => {
  const value = normalizeHeader(raw || '')
  if (value.includes('vendu')) return 'vendu'
  if (value.includes('desir') || value.includes('envie') || value.includes('wish')) return 'desire'
  if (value.includes('commande')) return 'commande'
  if (value.includes('ebook') || value.includes('numerique') || value.includes('kindle')) return 'ebook'
  if (value.includes('audio')) return 'audio'
  return 'possede'
}

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState(Boolean(supabase))
  const [demo, setDemo] = useState(!supabase)
  const [items, setItems] = useState<UserBook[]>(demo ? demoBooks : [])
  const [authorsList, setAuthorsList] = useState<RefItem[]>([])
  const [genresList, setGenresList] = useState<RefItem[]>([])
  const [formatsList, setFormatsList] = useState<RefItem[]>([])
  const [publishersList, setPublishersList] = useState<RefItem[]>([])
  const [profile, setProfile] = useState<Profile>({
    first_name: demo ? 'Camille' : '',
    last_name: demo ? 'Dupont' : '',
    username: demo ? 'camille_lit' : '',
    avatar_url: null,
    annual_goal: 24,
    reading_speed_pages_per_hour: 40,
    share_readings: true,
    share_stats: true,
  })
  const [page, setPage] = useState<View>('home')
  const [selected, setSelected] = useState<UserBook | null>(null)
  const [adding, setAdding] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showNewYearGoal, setShowNewYearGoal] = useState(false)

  useEffect(() => {
    if ((!demo && !session) || loading) return
    const now = new Date()
    const isJanFirst = now.getMonth() === 0 && now.getDate() === 1
    if (!isJanFirst) return

    const year = now.getFullYear()
    const storageKey = `trope_goal_prompt_shown_${session?.user.id ?? 'demo'}_${year}`
    if (!localStorage.getItem(storageKey)) {
      setShowNewYearGoal(true)
    }
  }, [demo, session, loading])

  const closeNewYearGoal = () => {
    const year = new Date().getFullYear()
    const storageKey = `trope_goal_prompt_shown_${session?.user.id ?? 'demo'}_${year}`
    localStorage.setItem(storageKey, '1')
    setShowNewYearGoal(false)
  }

  const authorOptions = useMemo(() => {
    const names = new Set<string>()
    authorsList.forEach(a => names.add(a.name))
    items.forEach(i => { if (i.book.author?.trim()) names.add(i.book.author.trim()) })
    return [...names].sort((a, b) => a.localeCompare(b, 'fr'))
  }, [authorsList, items])

  const genreOptions = useMemo(() => {
    const byKey = new Map<string, string>()
    genresList.forEach(g => {
      const clean = g.name.trim()
      const key = normalizeMatchText(clean)
      if (clean && !byKey.has(key)) byKey.set(key, clean)
    })
    items.forEach(i => {
      const clean = i.book.genre?.trim()
      if (!clean) return
      const key = normalizeMatchText(clean)
      if (!byKey.has(key)) byKey.set(key, clean)
    })
    return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'fr'))
  }, [genresList, items])

  const formatOptions = useMemo(() => {
    const names = new Set<string>(DEFAULT_FORMAT_OPTIONS)
    formatsList.forEach(f => names.add(f.name))
    items.forEach(i => {
      if (i.book.format?.trim()) names.add(i.book.format.trim())
      ;(i.book.editions ?? []).forEach(e => { if (e.format?.trim()) names.add(e.format.trim()) })
    })
    return [...names].sort((a, b) => a.localeCompare(b, 'fr'))
  }, [formatsList, items])

  const publisherOptions = useMemo(() => {
    const names = new Set<string>()
    publishersList.forEach(p => names.add(p.name))
    items.forEach(i => {
      if (i.book.publisher?.trim()) names.add(i.book.publisher.trim())
      ;(i.book.editions ?? []).forEach(e => { if (e.publisher?.trim()) names.add(e.publisher.trim()) })
    })
    return [...names].sort((a, b) => a.localeCompare(b, 'fr'))
  }, [publishersList, items])

  const ensureRefId = useCallback(async (
    table: 'authors' | 'genres' | 'formats' | 'publishers',
    rawName?: string | null,
  ): Promise<{ id: string | null; name: string | null }> => {
    const clean = rawName?.trim() || ''
    if (!clean) return { id: null, name: null }

    const currentList =
      table === 'authors' ? authorsList
      : table === 'genres' ? genresList
      : table === 'formats' ? formatsList
      : publishersList
    const setter =
      table === 'authors' ? setAuthorsList
      : table === 'genres' ? setGenresList
      : table === 'formats' ? setFormatsList
      : setPublishersList

    const existingLocal = currentList.find(r => normalizeMatchText(r.name) === normalizeMatchText(clean))
    if (existingLocal) return { id: existingLocal.id, name: existingLocal.name }

    if (demo || !supabase) return { id: null, name: clean }

    const { data: existingDb } = await supabase
      .from(table)
      .select('id, name')
      .ilike('name', clean)
      .limit(1)
      .maybeSingle()

    if (existingDb) {
      setter(prev => prev.some(x => x.id === existingDb.id) ? prev : [...prev, existingDb as RefItem])
      return { id: existingDb.id, name: existingDb.name }
    }

    const { data: inserted, error: insertErr } = await supabase
      .from(table)
      .insert({ name: clean })
      .select('id, name')
      .single()

    if (insertErr) {
      const { data: retry } = await supabase.from(table).select('id, name').ilike('name', clean).limit(1).maybeSingle()
      if (retry) {
        setter(prev => prev.some(x => x.id === retry.id) ? prev : [...prev, retry as RefItem])
        return { id: retry.id, name: retry.name }
      }
      return { id: null, name: clean }
    }

    setter(prev => [...prev, inserted as RefItem])
    return { id: inserted.id, name: inserted.name }
  }, [authorsList, genresList, formatsList, publishersList, demo])

  const loadUserData = useCallback(async (userId: string, firstName?: string) => {
    if (!supabase) return
    setLoading(true)
    const [
      { data: profileData, error: profileError },
      { data: rows, error: booksError },
      { data: authorsData },
      { data: genresData },
      { data: formatsData },
      { data: publishersData },
    ] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase
        .from('user_books')
        .select(`*, book:books(${BOOK_SELECT}), reading_sessions(*)`)
        .eq('user_id', userId)
        .order('end_date', { ascending: false, nullsFirst: false }),
      supabase.from('authors').select('id, name').order('name'),
      supabase.from('genres').select('id, name').order('name'),
      supabase.from('formats').select('id, name').order('name'),
      supabase.from('publishers').select('id, name').order('name'),
    ])
    if (authorsData) setAuthorsList(authorsData as RefItem[])
    if (genresData) setGenresList(genresData as RefItem[])
    if (formatsData) setFormatsList(formatsData as RefItem[])
    if (publishersData) setPublishersList(publishersData as RefItem[])

    if (profileError || booksError) {
      setError(profileError?.message ?? booksError?.message ?? 'Impossible de charger vos livres.')
      setLoading(false)
      return
    }
    if (profileData) setProfile({
      first_name: profileData.first_name || firstName || 'Lecteur',
      last_name: profileData.last_name || '',
      username: profileData.username || '',
      avatar_url: profileData.avatar_url || null,
      annual_goal: profileData.annual_goal ?? 24,
      reading_speed_pages_per_hour: profileData.reading_speed_pages_per_hour ?? 40,
      share_readings: profileData.share_readings ?? true,
      share_stats: profileData.share_stats ?? true,
    })
    else {
      const name = firstName || 'Lecteur'
      const { error: insertError } = await supabase.from('profiles').insert({ id: userId, first_name: name, annual_goal: 24, reading_speed_pages_per_hour: 40, share_readings: true, share_stats: true })
      if (insertError) setError(insertError.message)
      else setProfile(current => ({ ...current, first_name: name }))
    }
    setItems((rows ?? []).map(row => {
      const rawBook = Array.isArray(row.book) ? row.book[0] : row.book
      return {
        ...row,
        book: mapBookFromDb(rawBook),
        reading_sessions: sortSessions(row.reading_sessions),
      }
    }) as UserBook[])
    setLoading(false)
  }, [])

  const displayName = profile.first_name || session?.user.user_metadata.first_name || 'Lecteur'

  useEffect(() => {
    if (!supabase) return
    let alive = true
    void supabase.auth.getSession().then(({ data }) => {
      if (!alive) return
      setSession(data.session)
      setAuthLoading(false)
      if (data.session) void loadUserData(data.session.user.id, data.session.user.user_metadata.first_name)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      setDemo(false)
      if (next) void loadUserData(next.user.id, next.user.user_metadata.first_name)
      else { setItems([]); setAuthLoading(false) }
    })
    return () => { alive = false; subscription.unsubscribe() }
  }, [loadUserData])

  const searchCatalog = useCallback(async (rawQuery: string): Promise<Book[]> => {
    const query = rawQuery.trim()
    if (!query) return []
    const isbn = query.replace(/[\s-]/g, '')
    const isIsbn = /^\d{10,13}$/.test(isbn) || /^\d{9}[\dXx]$/.test(isbn)
    if (demo) {
      const lower = query.toLowerCase()
      return items
        .map(item => item.book)
        .filter(b =>
          [b.title, b.author, b.series_name].some(v => v?.toLowerCase().includes(lower)) ||
          b.ean === isbn ||
          (b.editions ?? []).some(e => e.ean === isbn)
        )
    }
    if (!supabase) return []

    const matchingAuthorIds = authorsList
      .filter(a => normalizeMatchText(a.name).includes(normalizeMatchText(query)))
      .map(a => a.id)

    const orFilters = [`title.ilike.%${query}%`, `series_name.ilike.%${query}%`]
    if (matchingAuthorIds.length > 0) {
      orFilters.push(`author_id.in.(${matchingAuthorIds.join(',')})`)
    }

    const { data: byText, error: textErr } = await supabase
      .from('books')
      .select(BOOK_SELECT)
      .or(orFilters.join(','))
      .limit(10)
    if (textErr) throw new Error(textErr.message)
    const results = (byText ?? []).map(mapBookFromDb)
    if (results.length > 0 || !isIsbn) return results

    const { data: edMatches, error: edErr } = await supabase
      .from('book_editions')
      .select('book_id')
      .eq('ean', isbn)
      .limit(10)
    if (edErr) throw new Error(edErr.message)
    const bookIds = [...new Set((edMatches ?? []).map(r => r.book_id))]
    if (!bookIds.length) return []
    const { data: byEdition, error: byEdErr } = await supabase
      .from('books')
      .select(BOOK_SELECT)
      .in('id', bookIds)
      .limit(10)
    if (byEdErr) throw new Error(byEdErr.message)
    return (byEdition ?? []).map(mapBookFromDb)
  }, [demo, items, authorsList])

  const updateRecord = async (item: UserBook, patch: UserBookPatch) => {
    setError('')
    const applyLocal = (sessions?: ReadingSession[], resolvedBook?: Partial<Book>) => {
      const next: UserBook = {
        ...item,
        ...patch,
        book: (patch.book || resolvedBook) ? { ...item.book, ...patch.book, ...resolvedBook } : item.book,
        reading_sessions: sessions !== undefined ? sortSessions(sessions) : item.reading_sessions,
      }
      setItems(all => all.map(book => book.id === item.id ? next : book))
      setSelected(current => current?.id === item.id ? next : current)
    }
    if (demo) { applyLocal(); return true }
    if (!supabase || !session) {
      setError('Session Supabase indisponible. Reconnectez-vous puis réessayez.')
      return false
    }
    try {
      let resolvedBookLocal: Partial<Book> | undefined
      if (patch.book && Object.keys(patch.book).length > 0) {
        resolvedBookLocal = { ...patch.book }
        const dbPayload: Record<string, unknown> = {}

        if ('title' in patch.book) dbPayload.title = patch.book.title
        if ('ean' in patch.book) dbPayload.ean = patch.book.ean
        if ('has_sprayed_edges' in patch.book) dbPayload.has_sprayed_edges = patch.book.has_sprayed_edges
        if ('series_name' in patch.book) dbPayload.series_name = patch.book.series_name
        if ('series_position' in patch.book) dbPayload.series_position = patch.book.series_position
        if ('synopsis' in patch.book) dbPayload.synopsis = patch.book.synopsis
        if ('cover_url' in patch.book) dbPayload.cover_url = patch.book.cover_url

        if ('author' in patch.book) {
          const ref = await ensureRefId('authors', patch.book.author)
          dbPayload.author_id = ref.id
          resolvedBookLocal.author = ref.name
          resolvedBookLocal.author_id = ref.id
        }
        if ('genre' in patch.book) {
          const ref = await ensureRefId('genres', patch.book.genre)
          dbPayload.genre_id = ref.id
          resolvedBookLocal.genre = ref.name
          resolvedBookLocal.genre_id = ref.id
        }
        if ('format' in patch.book) {
          const ref = await ensureRefId('formats', patch.book.format)
          dbPayload.format_id = ref.id
          resolvedBookLocal.format = ref.name
          resolvedBookLocal.format_id = ref.id
        }
        if ('publisher' in patch.book) {
          const ref = await ensureRefId('publishers', patch.book.publisher)
          dbPayload.publisher_id = ref.id
          resolvedBookLocal.publisher = ref.name
          resolvedBookLocal.publisher_id = ref.id
        }

        const { data: updatedBook, error: bookUpdateError } = await supabase.from('books')
          .update(dbPayload)
          .eq('id', item.book.id)
          .select('id')
          .maybeSingle()
        if (bookUpdateError) { setError(bookUpdateError.message); return false }
        if (!updatedBook) {
          setError('Aucun livre correspondant n’a été modifié dans le catalogue.')
          return false
        }
      }
      if (Object.keys(patch).some(key => key !== 'book' && key !== 'reading_sessions')) {
        const { error: updateError } = await supabase.from('user_books').update({
          status: patch.status ?? item.status,
          pages_read: patch.pages_read ?? item.pages_read,
          rating: patch.rating === undefined ? item.rating : patch.rating,
          comments: patch.comments ?? item.comments,
          end_date: (patch.end_date === undefined ? item.end_date : patch.end_date) || null,
          start_date: (patch.start_date === undefined ? item.start_date : patch.start_date) || null,
          possession: patch.possession ?? item.possession,
          purchase_date: (patch.purchase_date === undefined ? item.purchase_date : patch.purchase_date) || null,
          selected_cover_url: patch.selected_cover_url === undefined ? item.selected_cover_url : patch.selected_cover_url,
        }).eq('id', item.id).eq('user_id', session.user.id)
        if (updateError) { setError(updateError.message); return false }
      }
      applyLocal(undefined, resolvedBookLocal)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
      return false
    }
    return true
  }

  const addEdition = async (item: UserBook, edition: Omit<BookEdition, 'id' | 'book_id' | 'created_at'>) => {
    setError('')
    const cleanName = edition.name?.trim() || null
    const cleanEan = edition.ean?.replace(/[\s-]/g, '') || null
    const cleanPageCount = edition.page_count != null && edition.page_count > 0 ? Math.round(edition.page_count) : null
    const cleanCover = edition.cover_url?.trim() || null
    const cleanJaspage = Boolean(edition.has_sprayed_edges)
    const [fmtRef, pubRef] = await Promise.all([
      ensureRefId('formats', edition.format),
      ensureRefId('publishers', edition.publisher),
    ])

    let created: BookEdition
    if (demo) {
      created = {
        id: `ed-${Date.now()}-${Math.random()}`,
        book_id: item.book.id,
        name: cleanName,
        ean: cleanEan,
        page_count: cleanPageCount,
        format: fmtRef.name,
        format_id: fmtRef.id,
        publisher: pubRef.name,
        publisher_id: pubRef.id,
        cover_url: cleanCover,
        has_sprayed_edges: cleanJaspage,
      }
    } else {
      if (!supabase || !session) return false
      const { data: row, error: insErr } = await supabase
        .from('book_editions')
        .insert({
          book_id: item.book.id,
          name: cleanName,
          ean: cleanEan,
          page_count: cleanPageCount,
          format_id: fmtRef.id,
          publisher_id: pubRef.id,
          cover_url: cleanCover,
          has_sprayed_edges: cleanJaspage,
        })
        .select(EDITION_SELECT)
        .single()
      if (insErr) { setError(insErr.message); return false }
      created = mapEditionFromDb(row)
    }
    const nextEditions = [...(item.book.editions ?? []), created]
    const nextItem: UserBook = {
      ...item,
      book: { ...item.book, editions: nextEditions },
      selected_cover_url: item.selected_cover_url || cleanCover || item.selected_cover_url,
    }
    setItems(all => all.map(b => b.id === item.id ? nextItem : b))
    setSelected(cur => cur?.id === item.id ? nextItem : cur)
    setNotice('Édition ajoutée au livre')
    return true
  }

  const updateEdition = async (item: UserBook, editionId: string, patch: Partial<BookEdition>) => {
    setError('')
    const [fmtRef, pubRef] = await Promise.all([
      ensureRefId('formats', patch.format),
      ensureRefId('publishers', patch.publisher),
    ])
    const cleanPageCount = patch.page_count != null && patch.page_count > 0 ? Math.round(patch.page_count) : null
    const dbPatch = {
      name: patch.name?.trim() || null,
      ean: patch.ean?.replace(/[\s-]/g, '') || null,
      page_count: cleanPageCount,
      format_id: fmtRef.id,
      publisher_id: pubRef.id,
      cover_url: patch.cover_url?.trim() || null,
      has_sprayed_edges: Boolean(patch.has_sprayed_edges),
    }
    if (!demo) {
      if (!supabase || !session) return false
      const { error: updErr } = await supabase
        .from('book_editions')
        .update(dbPatch)
        .eq('id', editionId)
      if (updErr) { setError(updErr.message); return false }
    }
    const localPatch = {
      ...dbPatch,
      format: fmtRef.name,
      publisher: pubRef.name,
    }
    const nextEditions = (item.book.editions ?? []).map(e => e.id === editionId ? { ...e, ...localPatch } : e)
    const nextItem: UserBook = {
      ...item,
      book: { ...item.book, editions: nextEditions },
    }
    setItems(all => all.map(b => b.id === item.id ? nextItem : b))
    setSelected(cur => cur?.id === item.id ? nextItem : cur)
    setNotice('Édition modifiée')
    return true
  }

  const deleteEdition = async (item: UserBook, editionId: string) => {
    setError('')
    if (!demo) {
      if (!supabase || !session) return false
      const { error: delErr } = await supabase.from('book_editions').delete().eq('id', editionId)
      if (delErr) { setError(delErr.message); return false }
    }
    const nextEditions = (item.book.editions ?? []).filter(e => e.id !== editionId)
    const nextItem: UserBook = {
      ...item,
      book: { ...item.book, editions: nextEditions },
    }
    setItems(all => all.map(b => b.id === item.id ? nextItem : b))
    setSelected(cur => cur?.id === item.id ? nextItem : cur)
    setNotice('Édition supprimée')
    return true
  }

  const addReadingSession = async (item: UserBook, data: Omit<ReadingSession, 'id' | 'user_book_id'>) => {
    setError('')
    const existing = item.reading_sessions ?? []
    let created: ReadingSession
    if (demo) {
      created = { id: `rs-${Date.now()}-${Math.random()}`, user_book_id: item.id, ...data }
    } else {
      if (!supabase || !session) return false
      const { data: row, error: insertErr } = await supabase
        .from('reading_sessions')
        .insert({
          user_book_id: item.id,
          edition_id: data.edition_id || null,
          start_date: data.start_date || null,
          end_date: data.end_date || null,
          pages_read: data.pages_read ?? 0,
          format: data.format || null,
          rating: data.rating ?? null,
          comments: data.comments || null,
        })
        .select()
        .single()
      if (insertErr) { setError(insertErr.message); return false }
      created = row as ReadingSession
    }
    const nextSessions = sortSessions([...existing, created])
    const latest = nextSessions[nextSessions.length - 1]
    const completedCount = nextSessions.filter(s => Boolean(s.end_date)).length
    const nextStatus: Status = latest.end_date
      ? (completedCount >= 2 ? 'relu' : 'lu')
      : 'en_cours'
    await updateRecord(item, {
      status: nextStatus,
      start_date: latest.start_date ?? null,
      end_date: latest.end_date ?? null,
      pages_read: latest.pages_read ?? item.pages_read,
      reading_sessions: nextSessions,
    })
    return true
  }

  const updateReadingSession = async (item: UserBook, sessionId: string, patch: Partial<ReadingSession>) => {
    setError('')
    const previousSessions = item.reading_sessions ?? []
    const nextSessions = sortSessions(previousSessions.map(s => s.id === sessionId ? { ...s, ...patch } : s))
    const latest = nextSessions[nextSessions.length - 1]
    const completedCount = nextSessions.filter(s => Boolean(s.end_date)).length
    const nextStatus: Status = latest
      ? (latest.end_date ? (completedCount >= 2 ? 'relu' : 'lu') : 'en_cours')
      : item.status

    const nextItem: UserBook = {
      ...item,
      status: nextStatus,
      start_date: latest?.start_date ?? null,
      end_date: latest?.end_date ?? null,
      pages_read: latest?.pages_read ?? item.pages_read,
      reading_sessions: nextSessions,
    }
    setItems(all => all.map(b => b.id === item.id ? nextItem : b))
    setSelected(cur => cur?.id === item.id ? nextItem : cur)

    if (demo) return true
    if (!supabase || !session) {
      setError('Session Supabase indisponible.')
      return false
    }

    const payload: Record<string, unknown> = {}
    if ('edition_id' in patch) payload.edition_id = patch.edition_id || null
    if ('start_date' in patch) payload.start_date = patch.start_date || null
    if ('end_date' in patch) payload.end_date = patch.end_date || null
    if ('pages_read' in patch) payload.pages_read = patch.pages_read
    if ('format' in patch) payload.format = patch.format || null
    if ('rating' in patch) payload.rating = patch.rating ?? null
    if ('comments' in patch) payload.comments = patch.comments ?? null

    const { data: updatedRows, error: updErr } = await supabase
      .from('reading_sessions')
      .update(payload)
      .eq('id', sessionId)
      .select('id, edition_id, format')

    if (updErr) {
      setError(`Erreur Supabase : ${updErr.message}`)
      return false
    }
    if (!updatedRows || updatedRows.length === 0) {
      setError('Modification bloquée par les règles RLS (0 ligne mise à jour dans reading_sessions).')
      return false
    }

    await supabase.from('user_books').update({
      status: nextStatus,
      start_date: latest?.start_date ?? null,
      end_date: latest?.end_date ?? null,
      pages_read: latest?.pages_read ?? item.pages_read,
    }).eq('id', item.id).eq('user_id', session.user.id)

    return true
  }

  const deleteReadingSession = async (item: UserBook, sessionId: string) => {
    setError('')
    if (!demo) {
      if (!supabase || !session) return false
      const { error: delErr } = await supabase.from('reading_sessions').delete().eq('id', sessionId)
      if (delErr) { setError(delErr.message); return false }
    }
    const nextSessions = sortSessions((item.reading_sessions ?? []).filter(s => s.id !== sessionId))
    const latest = nextSessions[nextSessions.length - 1]
    const completedCount = nextSessions.filter(s => Boolean(s.end_date)).length
    const nextStatus: Status = nextSessions.length === 0
      ? 'a_lire'
      : (latest.end_date ? (completedCount >= 2 ? 'relu' : 'lu') : 'en_cours')
    await updateRecord(item, {
      status: nextStatus,
      start_date: latest?.start_date ?? null,
      end_date: latest?.end_date ?? null,
      pages_read: latest?.pages_read ?? 0,
      reading_sessions: nextSessions,
    })
    return true
  }

  const uploadBookCover = async (file: File, bookId?: string) => {
    if (!supabase || !session) throw new Error('Connectez-vous à Supabase pour importer une couverture.')
    if (!file.type.startsWith('image/')) throw new Error('Le fichier sélectionné doit être une image.')
    const extension = file.name.match(/\.([a-zA-Z0-9]+)$/)?.[1]?.toLowerCase()
      || file.type.split('/')[1]?.replace(/[^a-z0-9]/g, '')
      || 'img'
    const safeBookId = bookId?.replace(/[^a-zA-Z0-9_-]/g, '') || 'new'
    const path = `${safeBookId}-${Date.now()}.${extension}`
    const { error: uploadError } = await supabase.storage.from('book-covers').upload(path, file, {
      contentType: file.type,
      upsert: false,
    })
    if (uploadError) throw new Error(`Échec de l’import de la couverture : ${uploadError.message}`)
    return supabase.storage.from('book-covers').getPublicUrl(path).data.publicUrl
  }

  const uploadAvatar = async (file: File) => {
    if (!supabase || !session) throw new Error('Connectez-vous pour importer une photo de profil.')
    if (!file.type.startsWith('image/')) throw new Error('Le fichier sélectionné doit être une image.')
    const extension = file.name.match(/\.([a-zA-Z0-9]+)$/)?.[1]?.toLowerCase()
      || file.type.split('/')[1]?.replace(/[^a-z0-9]/g, '')
      || 'jpg'
    const path = `${session.user.id}/avatar-${Date.now()}.${extension}`
    const { error: uploadError } = await supabase.storage.from('avatars').upload(path, file, {
      contentType: file.type,
      upsert: true,
    })
    if (uploadError) throw new Error(`Échec de l’import de la photo : ${uploadError.message}`)
    return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
  }

  const deleteRecord = async (item: UserBook) => {
    if (demo) {
      setItems(all => all.filter(book => book.id !== item.id))
      return true
    }
    if (!supabase || !session) return false
    const { data: deleted, error: deleteError } = await supabase.from('user_books')
      .delete()
      .eq('id', item.id)
      .eq('user_id', session.user.id)
      .select('id')
      .maybeSingle()
    if (deleteError) { setError(deleteError.message); return false }
    if (!deleted) {
      setError('Ce livre n’a pas pu être retiré de votre bibliothèque.')
      return false
    }
    setItems(all => all.filter(book => book.id !== item.id))
    return true
  }

  const addRecord = async (book: Book, privateData: Partial<UserBook>, editionName?: string) => {
    const cleanTitle = book.title.trim()
    const cleanAuthor = (book.author || '').trim()
    const cleanEan = (book.ean || '').replace(/[\s-]/g, '') || null
    const cleanPageCount = book.page_count != null && book.page_count > 0 ? Math.round(book.page_count) : null
    const cleanSeriesName = (book.series_name || '').trim() || null
    const cleanSeriesPosition = book.series_position ?? null
    const cleanFormat = (book.format || '').trim() || null
    const cleanPublisher = (book.publisher || '').trim() || null
    const cleanCover = (book.cover_url || '').trim() || null
    const cleanJaspage = Boolean(book.has_sprayed_edges)
    const cleanEditionName = (editionName || '').trim() || null

    if (demo) {
      const targetTitle = normalizeMatchText(cleanTitle)
      const targetAuthor = normalizeMatchText(cleanAuthor)
      const targetSeries = normalizeMatchText(cleanSeriesName)
      const existingDemo = items.find(i =>
        (
          normalizeMatchText(i.book.title) === targetTitle &&
          (!targetAuthor || normalizeMatchText(i.book.author) === targetAuthor) &&
          (!targetSeries || normalizeMatchText(i.book.series_name) === targetSeries) &&
          (cleanSeriesPosition == null || (i.book.series_position ?? null) === cleanSeriesPosition)
        ) ||
        (cleanEan && (i.book.ean?.replace(/[\s-]/g, '') === cleanEan || (i.book.editions ?? []).some(e => e.ean === cleanEan)))
      )
      if (existingDemo) return null
      const id = `local-${Date.now()}-${Math.random()}`
      const bookId = book.id || `b-${Date.now()}-${Math.random()}`
      const initialEditions: BookEdition[] = (cleanEditionName || cleanEan || cleanCover || cleanFormat || cleanPublisher || cleanPageCount)
        ? [{ id: `ed-${Date.now()}`, book_id: bookId, name: cleanEditionName || cleanFormat || null, ean: cleanEan, page_count: cleanPageCount, format: cleanFormat, publisher: cleanPublisher, cover_url: cleanCover, has_sprayed_edges: cleanJaspage }]
        : []
      const initialSessions: ReadingSession[] = (privateData.start_date || privateData.end_date || privateData.status === 'en_cours' || privateData.status === 'lu' || privateData.status === 'relu')
        ? [{ id: `rs-${Date.now()}`, user_book_id: id, edition_id: initialEditions[0]?.id || null, start_date: privateData.start_date || null, end_date: privateData.end_date || null, pages_read: privateData.pages_read ?? 0, format: cleanFormat, rating: privateData.rating ?? null }]
        : []
      const record: UserBook = {
        id,
        book: { ...book, id: bookId, title: cleanTitle, author: cleanAuthor || null, ean: cleanEan, page_count: cleanPageCount, series_name: cleanSeriesName, series_position: cleanSeriesPosition, format: cleanFormat, has_sprayed_edges: cleanJaspage, publisher: cleanPublisher, cover_url: cleanCover, editions: initialEditions },
        possession: privateData.possession ?? 'possede',
        status: privateData.status ?? (privateData.possession === 'desire' ? 'wishlist' : privateData.possession === 'commande' ? 'commande' : 'a_lire'),
        pages_read: privateData.pages_read ?? 0,
        selected_cover_url: cleanCover,
        reading_sessions: initialSessions,
        ...privateData,
      }
      setItems(all => [record, ...all])
      setNotice('Livre ajouté à votre bibliothèque')
      return record
    }

    if (!supabase || !session) return null

    let bookId = book.id
    const [authorRef, genreRef, formatRef, publisherRef] = await Promise.all([
      ensureRefId('authors', cleanAuthor),
      ensureRefId('genres', book.genre),
      ensureRefId('formats', cleanFormat),
      ensureRefId('publishers', cleanPublisher),
    ])

    if (!bookId) {
      const targetTitle = normalizeMatchText(cleanTitle)
      const targetSeries = normalizeMatchText(cleanSeriesName)

      const { data: candidates, error: metaError } = await supabase
        .from('books')
        .select('id, title, author_id, series_name, series_position')
        .ilike('title', cleanTitle.replace(/[%_]/g, ''))
        .limit(20)

      if (metaError) { setError(metaError.message); return null }

      const match = (candidates ?? []).find(candidate => {
        const sameTitle = normalizeMatchText(candidate.title) === targetTitle
        const sameAuthor = !authorRef.id || candidate.author_id === authorRef.id
        const sameSeries = !targetSeries || normalizeMatchText(candidate.series_name) === targetSeries
        const samePos = cleanSeriesPosition == null || candidate.series_position === cleanSeriesPosition
        return sameTitle && sameAuthor && sameSeries && samePos
      })

      if (match) bookId = match.id
    }

    if (!bookId && cleanEan) {
      const { data: existingEd, error: edLookupError } = await supabase
        .from('book_editions')
        .select('book_id')
        .eq('ean', cleanEan)
        .limit(1)
        .maybeSingle()
      if (edLookupError) { setError(edLookupError.message); return null }
      if (existingEd) bookId = existingEd.book_id
    }

    if (!bookId) {
      const { data: savedBook, error: bookError } = await supabase.from('books').insert({
        ean: cleanEan,
        title: cleanTitle,
        author_id: authorRef.id,
        cover_url: cleanCover,
        publisher_id: publisherRef.id,
        genre_id: genreRef.id,
        series_name: cleanSeriesName,
        series_position: cleanSeriesPosition,
        format_id: formatRef.id,
        has_sprayed_edges: cleanJaspage,
        synopsis: book.synopsis || null,
        created_by: session.user.id,
      }).select('id').single()
      if (bookError) { setError(bookError.message); return null }
      bookId = savedBook.id
      book = {
        ...book,
        id: bookId,
        title: cleanTitle,
        author: authorRef.name,
        author_id: authorRef.id,
        genre: genreRef.name,
        genre_id: genreRef.id,
        ean: cleanEan,
        page_count: cleanPageCount,
        series_name: cleanSeriesName,
        series_position: cleanSeriesPosition,
        format: formatRef.name,
        format_id: formatRef.id,
        has_sprayed_edges: cleanJaspage,
        publisher: publisherRef.name,
        publisher_id: publisherRef.id,
        cover_url: cleanCover,
      }
    }

    let currentEditions: BookEdition[] = book.editions ?? []
    if (cleanEditionName || cleanEan || cleanCover || formatRef.id || publisherRef.id || cleanPageCount) {
      const { data: existingEditions } = await supabase
        .from('book_editions')
        .select(EDITION_SELECT)
        .eq('book_id', bookId)
      currentEditions = (existingEditions ?? []).map(mapEditionFromDb)
      const alreadyExists = currentEditions.some(e =>
        (cleanEan && e.ean === cleanEan) ||
        (!cleanEan && (e.name || null) === cleanEditionName && e.cover_url === cleanCover && e.format_id === formatRef.id && e.publisher_id === publisherRef.id && (e.page_count ?? null) === cleanPageCount)
      )
      if (!alreadyExists) {
        const { data: newEd } = await supabase.from('book_editions').insert({
          book_id: bookId,
          name: cleanEditionName,
          ean: cleanEan,
          page_count: cleanPageCount,
          format_id: formatRef.id,
          publisher_id: publisherRef.id,
          cover_url: cleanCover,
          has_sprayed_edges: cleanJaspage,
        }).select(EDITION_SELECT).single()
        if (newEd) currentEditions = [...currentEditions, mapEditionFromDb(newEd)]
      }
    }

    if (!book.id) book = { ...book, id: bookId }
    book = { ...book, editions: currentEditions }

    const { data: existingUserBook } = await supabase
      .from('user_books')
      .select('id')
      .eq('user_id', session.user.id)
      .eq('book_id', bookId)
      .maybeSingle()

    if (existingUserBook) return null

    const finalStatus = privateData.status ?? (privateData.possession === 'desire' ? 'wishlist' : privateData.possession === 'commande' ? 'commande' : 'a_lire')
    const { data: relation, error: relationError } = await supabase.from('user_books').insert({
      user_id: session.user.id, book_id: bookId, possession: privateData.possession ?? 'possede',
      status: finalStatus,
      pages_read: privateData.pages_read ?? 0,
      start_date: privateData.start_date || null, end_date: privateData.end_date || null,
      purchase_date: privateData.purchase_date || null,
      rating: privateData.rating ?? null, comments: privateData.comments || null,
      selected_cover_url: cleanCover,
    }).select().single()

    if (relationError) { setError(relationError.message); return null }

    let createdSessions: ReadingSession[] = []
    if (privateData.start_date || privateData.end_date || finalStatus === 'en_cours' || finalStatus === 'lu' || finalStatus === 'relu') {
      const { data: rs } = await supabase.from('reading_sessions').insert({
        user_book_id: relation.id,
        edition_id: currentEditions[0]?.id || null,
        start_date: privateData.start_date || null,
        end_date: privateData.end_date || null,
        pages_read: privateData.pages_read ?? 0,
        format: formatRef.name,
        rating: privateData.rating ?? null,
        comments: privateData.comments || null,
      }).select().single()
      if (rs) createdSessions = [rs as ReadingSession]
    }

    const saved: UserBook = {
      ...relation,
      book,
      selected_cover_url: cleanCover,
      reading_sessions: createdSessions,
    } as UserBook
    setItems(all => [saved, ...all])
    return saved
  }

  const importCsvBooks = async (file: File) => {
    const rawText = await file.text()
    const rows = parseCsvRows(rawText)
    if (rows.length < 2) throw new Error('Le fichier CSV doit contenir une ligne d’en-tête et au moins un livre.')
    const headers = rows[0].map(normalizeHeader)
    const getCell = (row: string[], keys: string[]) => {
      for (const key of keys) {
        const index = headers.indexOf(normalizeHeader(key))
        if (index !== -1 && row[index] !== undefined && row[index] !== '') return row[index]
      }
      return ''
    }
    let imported = 0
    let skipped = 0
    const seenInCsv = new Set<string>()

    for (const row of rows.slice(1)) {
      const title = getCell(row, ['titre', 'title', 'nom'])
      if (!title) { skipped++; continue }
      const author = getCell(row, ['auteur', 'author']) || null
      const ean = (getCell(row, ['ean', 'isbn', 'eanisbn']) || '').replace(/[\s-]/g, '') || null
      const seriesName = getCell(row, ['saga', 'serie', 'series_name', 'series']) || null
      const seriesPosition = parseCsvNumber(getCell(row, ['tome', 'position', 'numerodetome', 'series_position', 'num']))
      const format = getCell(row, ['format']) || null
      const publisher = getCell(row, ['maison', 'editeur', 'maisondedition', 'publisher']) || null

      const dedupeKey = `work:${normalizeHeader(title)}|${normalizeHeader(author || '')}|${normalizeHeader(seriesName || '')}|${seriesPosition ?? ''}`
      if (seenInCsv.has(dedupeKey)) { skipped++; continue }
      seenInCsv.add(dedupeKey)

      const pageCount = parseCsvNumber(getCell(row, ['pages', 'nombredepages', 'nbpages', 'page_count']))
      const possession = parseCsvPossession(getCell(row, ['possession']))
      const status = parseCsvStatus(getCell(row, ['statut', 'status']), possession)
      const pagesReadRaw = parseCsvNumber(getCell(row, ['lues', 'pageslues', 'pages_read', 'pagelue']))
      const pagesRead = pagesReadRaw != null ? Math.round(pagesReadRaw) : (status === 'lu' || status === 'relu' ? Math.round(pageCount || 0) : 0)
      const bookData: Book = {
        id: '',
        title,
        author,
        ean,
        series_name: seriesName,
        series_position: seriesPosition,
        cover_url: getCell(row, ['url couverture', 'urlcouverture', 'couverture', 'cover_url', 'cover', 'image']) || null,
        publisher,
        genre: getCell(row, ['genre', 'categorie']) || null,
        page_count: pageCount != null ? Math.round(pageCount) : null,
        format,
        has_sprayed_edges: parseCsvBoolean(getCell(row, ['jaspage', 'sprayed', 'has_sprayed_edges'])),
        synopsis: getCell(row, ['resume', 'résumé', 'synopsis', 'sinopsis', 'description']) || null,
      }
      const privateData: Partial<UserBook> = {
        possession,
        status,
        pages_read: pagesRead,
        start_date: parseCsvDate(getCell(row, ['debut', 'début', 'debuteele', 'datededebut', 'start_date'])),
        end_date: parseCsvDate(getCell(row, ['fin', 'terminee', 'termineele', 'datedefin', 'end_date'])),
        purchase_date: parseCsvDate(getCell(row, ['achat', 'dateachat', 'datedachat', 'achetele', 'purchase_date'])),
        rating: parseCsvNumber(getCell(row, ['note', 'rating'])),
        comments: getCell(row, ['commentaire', 'commentaires', 'comments', 'avis']) || null,
      }
      const saved = await addRecord(bookData, privateData)
      if (saved) imported++
      else skipped++
    }
    setNotice(`${imported} livre${imported > 1 ? 's' : ''} importé${imported > 1 ? 's' : ''}${skipped ? ` (${skipped} doublon${skipped > 1 ? 's' : ''} ignoré${skipped > 1 ? 's' : ''})` : ''}`)
    return { imported, skipped }
  }

  const saveProfile = async (next: Profile) => {
    setError('')
    const cleanProfile: Profile = {
      ...next,
      username: next.username?.trim() || null,
      share_readings: next.share_readings ?? true,
      share_stats: next.share_stats ?? true,
    }
    if (demo) { setProfile(cleanProfile); setNotice('Vos préférences ont été enregistrées'); return }
    if (!supabase || !session) return
    const { error: saveError } = await supabase.from('profiles').upsert({ id: session.user.id, ...cleanProfile })
    if (saveError) {
      if (saveError.code === '23505') {
        setError('Ce pseudo est déjà utilisé, veuillez en choisir un autre.')
      } else {
        setError(saveError.message)
      }
    } else {
      setProfile(cleanProfile)
      setNotice('Vos préférences ont été enregistrées')
    }
  }

  const logout = async () => {
    if (supabase) await supabase.auth.signOut()
    setSession(null)
    setDemo(false)
    setItems([])
  }

  if (authLoading) return <div className="loading-screen"><LoaderCircle className="spin" size={30} /><span>Ouverture de votre bibliothèque…</span></div>
  if (!demo && !session) return <AuthScreen onDemo={() => {
    setDemo(true)
    setItems(demoBooks)
    setProfile(current => ({ ...current, first_name: 'Camille' }))
  }} />

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setPage('home')} aria-label="Accueil">
          <span className="brand-mark"><BookOpen size={19} /></span><span>Trope</span>
        </button>
        <div className="top-actions">
          {demo && <span className="demo-badge"><Sparkles size={13} /> Démo</span>}
          <button className="avatar-button" onClick={() => setPage('settings')} aria-label="Paramètres">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt=""
                style={{
                  width: '28px',
                  height: '28px',
                  objectFit: 'cover',
                  borderRadius: '50%',
                  display: 'block',
                  flexShrink: 0,
                }}
              />
            ) : (
              <span>{profile.first_name.slice(0, 1).toUpperCase()}</span>
            )}
            <Settings size={15} />
          </button>
        </div>
      </header>
      <main className="main-content">
        {error && <div className="alert error-alert"><span>{error}</span><button onClick={() => setError('')} aria-label="Fermer"><X size={16} /></button></div>}
        {notice && <div className="toast"><Check size={16} />{notice}<button onClick={() => setNotice('')} aria-label="Fermer"><X size={14} /></button></div>}
        {loading && <div className="sync-line"><LoaderCircle className="spin" size={14} /> Mise à jour de vos données</div>}
        {page === 'home' && <Dashboard items={items} profile={{ ...profile, first_name: displayName }} onOpen={setSelected} onPage={setPage} onAdd={() => setAdding(true)} />}
        {page === 'library' && <LibraryPage items={items} onOpen={setSelected} onAdd={() => setAdding(true)} />}
        {page === 'challenge' && (
          <ChallengeTab
            items={items}
            onStartReading={async (item) => {
              await updateRecord(item, {
                status: 'en_cours',
                start_date: item.start_date || new Date().toISOString().slice(0, 10),
              })
              setSelected(item)
            }}
            onOpenBook={(item) => setSelected(item)}
          />
        )}
        {page === 'calendar' && <CalendarTab items={items} onOpen={setSelected} />}
        {page === 'stats' && <StatsTab items={items} readingSpeed={profile.reading_speed_pages_per_hour} onOpen={setSelected} />}
        {page === 'friends' && (
          <FriendsTab supabase={supabase} currentUserId={session?.user.id} demo={demo} />
        )}
        {page === 'settings' && (
          <SettingsPage
            profile={{ ...profile, first_name: displayName }}
            userEmail={session?.user.email || ''}
            onSave={saveProfile}
            onUploadAvatar={uploadAvatar}
            onImportCsv={importCsvBooks}
            onLogout={logout}
            demo={demo}
          />
        )}
      </main>
      <nav className="bottom-nav" aria-label="Navigation principale">
        {([
          ['home', 'Accueil', Home],
          ['library', 'Bibliothèque', Library],
          ['challenge', 'Challenge', Trophy],
          ['calendar', 'Calendrier', CalendarDays],
          ['stats', 'Stats', ChartNoAxesColumnIncreasing],
          ['friends', 'Amis', Users],
        ] as const).map(([key, label, Icon]) => (
          <button className={`nav-item ${page === key ? 'active' : ''}`} key={key} onClick={() => setPage(key)}>
            <Icon size={20} strokeWidth={page === key ? 2.2 : 1.8} /><span>{label}</span>
          </button>
        ))}
      </nav>
      {selected && (
        <BookDetail
          item={selected}
          speed={profile.reading_speed_pages_per_hour}
          authorOptions={authorOptions}
          genreOptions={genreOptions}
          formatOptions={formatOptions}
          publisherOptions={publisherOptions}
          onClose={() => setSelected(null)}
          onUpdate={updateRecord}
          onAddEdition={addEdition}
          onUpdateEdition={updateEdition}
          onDeleteEdition={deleteEdition}
          onAddSession={addReadingSession}
          onUpdateSession={updateReadingSession}
          onDeleteSession={deleteReadingSession}
          onDelete={deleteRecord}
          onUploadCover={uploadBookCover}
          error={error}
          onClearError={() => setError('')}
        />
      )}
      {adding && (
        <AddBookModal
          authorOptions={authorOptions}
          genreOptions={genreOptions}
          formatOptions={formatOptions}
          publisherOptions={publisherOptions}
          onClose={() => setAdding(false)}
          onAdd={addRecord}
          onSearchCatalog={searchCatalog}
          onUploadCover={uploadBookCover}
        />
      )}
      {showNewYearGoal && (
        <NewYearGoalModal
          year={today.getFullYear()}
          currentGoal={profile.annual_goal}
          onClose={closeNewYearGoal}
          onSave={async (newGoal) => {
            await saveProfile({ ...profile, annual_goal: newGoal })
            closeNewYearGoal()
          }}
        />
      )}
    </div>
  )
}

function AuthScreen({ onDemo }: { onDemo: () => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [firstName, setFirstName] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) { setMessage('Configurez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY pour vous connecter.'); return }
    setBusy(true); setMessage('')
    const result = mode === 'signup'
      ? await supabase.auth.signUp({ email, password, options: { data: { first_name: firstName.trim() } } })
      : await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (result.error) setMessage(result.error.message)
    else if (mode === 'signup' && !result.data.session) setMessage('Un lien de confirmation vient de vous être envoyé.')
  }
  return (
    <div className="auth-shell">
      <div className="auth-visual">
        <div className="auth-brand"><span className="brand-mark"><BookOpen size={20} /></span> Trope</div>
        <div className="auth-visual-content">
          <span className="eyebrow"><Sparkles size={14} /> VOTRE CARNET DE LECTURE</span>
          <h1>Chaque livre<br />laisse une <em>trace.</em></h1>
          <p>Un espace doux pour suivre vos lectures, prendre le temps et savourer chaque page.</p>
          <div className="auth-books"><BookCover item={demoBooks[4]} /><BookCover item={demoBooks[0]} /><BookCover item={demoBooks[5]} /></div>
        </div>
        <span className="auth-caption">Une page après l’autre.</span>
      </div>
      <div className="auth-form-side">
        <form className="auth-form" onSubmit={submit}>
          <span className="eyebrow">{mode === 'login' ? 'RAVIE DE VOUS REVOIR' : 'BIENVENUE DANS VOTRE CARNET'}</span>
          <h2>{mode === 'login' ? 'On reprend où ?' : 'Votre histoire commence ici.'}</h2>
          <p className="muted">{mode === 'login' ? 'Connectez-vous pour retrouver vos lectures.' : 'Créez votre espace lecture personnel.'}</p>
          {mode === 'signup' && <label>Prénom<input required value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="Camille" autoComplete="given-name" /></label>}
          <label>Adresse e-mail<input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.fr" autoComplete="email" /></label>
          <label>Mot de passe<input required type="password" minLength={6} value={password} onChange={e => setPassword(e.target.value)} placeholder="6 caractères minimum" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
          {message && <p className="form-message">{message}</p>}
          <button className="button primary full-width" disabled={busy}>{busy ? <LoaderCircle className="spin" size={17} /> : mode === 'login' ? 'Se connecter' : 'Créer mon compte'}<ChevronRight size={17} /></button>
          <p className="auth-toggle">{mode === 'login' ? 'Pas encore de compte ?' : 'Déjà parmi nous ?'} <button type="button" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMessage('') }}>{mode === 'login' ? 'Créer un compte' : 'Se connecter'}</button></p>
          {!supabase && <button type="button" className="demo-link" onClick={onDemo}><Sparkles size={15} /> Explorer l’application en mode démo</button>}
        </form>
        <span className="auth-footnote">Vos lectures, votre espace. Tout simplement.</span>
      </div>
    </div>
  )
}

function Dashboard({ items, profile, onOpen, onPage, onAdd }: { items: UserBook[]; profile: Profile; onOpen: (item: UserBook) => void; onPage: (page: View) => void; onAdd: () => void }) {
  const [drawn, setDrawn] = useState<UserBook | null>(null)
  const [spinning, setSpinning] = useState(false)
  const inProgress = items.filter(item => item.status === 'en_cours')
  const completedUnique = items.filter(item => item.status === 'lu' || item.status === 'relu')
  const recentReads = items.flatMap(item => {
    const completedSessions = (item.reading_sessions ?? []).filter(session => Boolean(session.end_date))
    if (completedSessions.length) {
      return completedSessions.map(session => ({
        item,
        startDate: session.start_date ?? null,
        endDate: session.end_date!,
        rating: session.rating ?? item.rating ?? null,
      }))
    }
    if ((item.status === 'lu' || item.status === 'relu') && item.end_date) {
      return [{
        item,
        startDate: item.start_date ?? null,
        endDate: item.end_date,
        rating: item.rating ?? null,
      }]
    }
    return []
  }).sort((a, b) => b.endDate.localeCompare(a.endDate)).slice(0, 8)
  const currentYear = today.getFullYear()
  const readsThisYear = items.reduce((count, item) => {
    const sessions = item.reading_sessions ?? []
    if (sessions.length > 0) {
      return count + sessions.filter(
        s => s.start_date && s.end_date && new Date(`${s.end_date}T12:00:00`).getFullYear() === currentYear
      ).length
    }
    if (
      (item.status === 'lu' || item.status === 'relu') &&
      item.start_date &&
      item.end_date &&
      new Date(`${item.end_date}T12:00:00`).getFullYear() === currentYear
    ) {
      return count + 1
    }
    return count
  }, 0)
  const progress = Math.min(100, profile.annual_goal > 0 ? Math.round(readsThisYear / profile.annual_goal * 100) : 0)
  const draw = () => {
    const pal = items.filter(item => item.status === 'a_lire')
    if (!pal.length) return
    setSpinning(true); setDrawn(null)
    window.setTimeout(() => { setDrawn(pal[Math.floor(Math.random() * pal.length)]); setSpinning(false) }, 700)
  }
  return (
    <>
      <div className="greeting-row">
        <div><div className="date-line">{dateToday} <span>·</span> {currentYear}</div><h1>Bonjour, {profile.first_name}</h1><p>Un petit moment pour vous et vos lectures ?</p></div>
        <div className="dashboard-actions">
          <button className="button primary quick-add-button" onClick={onAdd}><Plus size={16} /><span className="quick-add-wide">Ajouter un livre</span><span className="quick-add-compact">Ajouter</span></button>
          <button className="button soft-button settings-shortcut" onClick={() => onPage('settings')}><Settings size={17} /><span>Mon espace</span></button>
        </div>
      </div>
      <section className="stats-strip">
        <div className="stat-block"><span className="stat-icon rose"><BookCheck size={17} /></span><span className="stat-label">Livres terminés</span><strong>{completedUnique.length}</strong><small>titres uniques lus</small></div>
        <div className="stat-block"><span className="stat-icon sage"><Sparkles size={16} /></span><span className="stat-label">Cette année</span><strong>{readsThisYear}<small className="stat-unit"> / {profile.annual_goal}</small></strong><small>lectures en {currentYear}</small></div>
        <div className="goal-block"><div className="goal-head"><span>Mon objectif annuel</span><span className="goal-value">{progress}%</span></div><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><small>{Math.max(0, profile.annual_goal - readsThisYear)} lectures pour atteindre votre objectif</small><div className="goal-decoration"><span /></div></div>
      </section>
      <div className="dashboard-columns">
        <section className="section-block reading-section">
          <SectionHeading eyebrow="AU FIL DES PAGES" title="Lecture en cours" action="Tout voir" onClick={() => onPage('library')} />
          {inProgress.length === 0 ? <div className="empty-reading"><span className="empty-icon"><BookOpen size={23} /></span><div><strong>Une nouvelle histoire vous attend.</strong><p>Choisissez un livre dans votre bibliothèque.</p></div><button onClick={() => onPage('library')}>Voir ma bibliothèque <ChevronRight size={15} /></button></div> :
            <div className="reading-list">{inProgress.map(item => {
              const total = getBookTotalPages(item)
              const done = Math.min(item.pages_read || 0, total || item.pages_read || 0)
              const ratio = total ? Math.round(done / total * 100) : 0
              return <button className="reading-card" key={item.id} onClick={() => onOpen(item)}>
                <BookCover item={item} /><span className="reading-info"><span className="reading-tag"><span className="status-dot" /> EN COURS DE LECTURE</span><strong>{item.book.title}</strong><small>{item.book.author}</small>
                  <span className="reading-progress"><span><span style={{ width: `${ratio}%` }} /></span><b>{ratio}%</b></span>
                  <span className="reading-meta"><span>Page {done}{total ? ` sur ${total}` : ''}</span><span>Débutée le {dateValue(item.start_date)}</span></span>
                  <span className="time-estimates"><span><Clock3 size={13} /> {hoursLabel(total, profile.reading_speed_pages_per_hour)} au total</span><span>{hoursLabel(Math.max(0, total - done), profile.reading_speed_pages_per_hour)} restants</span></span>
                </span><ChevronRight className="reading-arrow" size={18} />
              </button>
            })}</div>}
        </section>
        <aside className="side-column">
          <section className="roulette-card"><div className="roulette-top"><span className="roulette-icon"><Shuffle size={18} /></span><span className="mini-eyebrow">LE PETIT HASARD</span><span className="roulette-spark">✳</span></div><h3>À vous de<br /><em>tirer le fil.</em></h3><p>Le prochain livre à découvrir se cache peut-être ici.</p>
            {drawn ? <button className="drawn-book" onClick={() => onOpen(drawn)}><BookCover item={drawn} /><span><b>{drawn.book.title}</b><small>{drawn.book.author}</small><span className="drawn-action">Découvrir ce livre <ChevronRight size={13} /></span></span></button> : <button className="button dark-button full-width" disabled={!items.some(item => item.status === 'a_lire') || spinning} onClick={draw}>{spinning ? <LoaderCircle className="spin" size={16} /> : <Shuffle size={16} />}{spinning ? 'Le hasard choisit…' : 'Laisser le hasard choisir'}</button>}
          </section>
        </aside>
      </div>
      <section className="recent-reads-section">
        <SectionHeading eyebrow="VOS DERNIÈRES IMPRESSIONS" title="Dernières lectures" action="Bibliothèque" onClick={() => onPage('library')} />
        {recentReads.length ? (
          <div className="recent-reads-scroll">
            {recentReads.map((read, index) => (
              <button
                type="button"
                className="recent-read-card"
                key={`${read.item.id}-${read.endDate}-${index}`}
                onClick={() => onOpen(read.item)}
              >
                <BookCover item={read.item} />
                <span className="recent-read-card-info">
                  <b>{read.item.book.title}</b>
                  <span className="recent-read-card-rating">
                    {read.rating ? <StarRating rating={read.rating} /> : <small>Non noté</small>}
                  </span>
                  <small className="recent-read-card-date">{readDateLabel(read.startDate, read.endDate)}</small>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="recent-reads-empty">Vos livres terminés apparaîtront ici.</p>
        )}
      </section>
    </>
  )
}

function SectionHeading({ eyebrow, title, action, onClick }: { eyebrow: string; title: string; action?: string; onClick?: () => void }) {
  return <div className="section-heading"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div>{action && <button className="text-link" onClick={onClick}>{action}<ChevronRight size={14} /></button>}</div>
}

function BookCover({ item, small = false }: { item: UserBook; small?: boolean }) {
  const [failed, setFailed] = useState(false)
  const coverUrl = getBookDisplayCover(item)
  const colors = ['#c48f90', '#879b88', '#637e8d', '#d29f72', '#8c7d9a']
  const color = colors[(item.book.title.length + (item.book.author?.length || 0)) % colors.length]
  useEffect(() => { setFailed(false) }, [coverUrl])
  return <span className={`book-cover ${small ? 'small' : ''}`} style={{ backgroundColor: failed || !coverUrl ? color : undefined }}>
    {coverUrl && !failed ? <img src={coverUrl} alt="" onError={() => setFailed(true)} /> : <span className="cover-fallback"><span>{item.book.title}</span><small>{item.book.author}</small></span>}
  </span>
}

function StatusBadge({ status }: { status: Status }) {
  return <span className={`status-pill ${status}`}>{tableStatusLabel[status]}</span>
}

function StarRating({ rating }: { rating?: number | null }) {
  const value = Math.max(0, Math.min(5, rating || 0))
  return <span className="five-star-rating" aria-label={`Note : ${value} sur 5`} title={`${value} / 5`}>
    {Array.from({ length: 5 }, (_, index) => <span key={index} className={index < value ? 'filled' : ''}>★</span>)}
  </span>
}

function LibraryPage({ items, onOpen, onAdd }: { items: UserBook[]; onOpen: (item: UserBook) => void; onAdd: () => void }) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [possession, setPossession] = useState('all')
  const [genre, setGenre] = useState('all')
  const [sort, setSort] = useState('title')
  const [mode, setMode] = useState<DisplayMode>('grid')
  const [showFilters, setShowFilters] = useState(false)
  const genres = [...new Set(items.map(item => item.book.genre).filter(Boolean))] as string[]
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return [...items].filter(item => {
      const editionEans = (item.book.editions ?? []).map(e => e.ean || '')
      const matches = !query || [item.book.title, item.book.author, item.book.ean, item.book.series_name, ...editionEans].some(value => value?.toLowerCase().includes(query))
      return matches && (status === 'all' || item.status === status) && (possession === 'all' || item.possession === possession) && (genre === 'all' || item.book.genre === genre)
    }).sort((a, b) => {
      if (sort === 'author') return (a.book.author || '').localeCompare(b.book.author || '')
      if (sort === 'rating') return (b.rating || 0) - (a.rating || 0)
      if (sort === 'end_date') return (b.end_date || '').localeCompare(a.end_date || '')
      return formatBookHeading(a.book).localeCompare(formatBookHeading(b.book))
    })
  }, [items, search, status, possession, genre, sort])
  return <>
    <div className="library-title-row"><div><span className="eyebrow">VOTRE PETIT MONDE DE PAPIER</span><h1>Ma bibliothèque<span className="title-count">{items.length}</span></h1><p>Les histoires qui vous accompagnent.</p></div><button className="button primary add-top" onClick={onAdd}><Plus size={18} /> Ajouter un livre</button></div>
    <div className="library-toolbar"><label className="search-box"><Search size={17} /><input aria-label="Rechercher" value={search} onChange={e => setSearch(e.target.value)} placeholder="Un titre, un auteur, une saga, un ISBN…" />{search && <button onClick={() => setSearch('')} aria-label="Effacer"><X size={15} /></button>}</label>
      <button className={`filter-toggle ${showFilters ? 'selected' : ''}`} onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal size={16} /> Filtres <ChevronDown size={14} /></button>
      <div className="view-switch" aria-label="Mode d’affichage">{([['grid', LayoutGrid, 'Vue grille (couvertures)'], ['cards', List, 'Vue cartes détaillées'], ['table', Table2, 'Vue tableau']] as const).map(([key, Icon, label]) => <button key={key} className={mode === key ? 'selected' : ''} onClick={() => setMode(key)} aria-label={label} title={label}><Icon size={16} /></button>)}</div>
    </div>
    {showFilters && <div className="filter-row"><label>Statut<select value={status} onChange={e => setStatus(e.target.value)}><option value="all">Tous les statuts</option>{Object.entries(statusLabel).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label><label>Possession<select value={possession} onChange={e => setPossession(e.target.value)}><option value="all">Tous les livres</option>{Object.entries(possessionLabel).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label><label>Genre<select value={genre} onChange={e => setGenre(e.target.value)}><option value="all">Tous les genres</option>{genres.map(value => <option key={value}>{value}</option>)}</select></label><label>Trier par<select value={sort} onChange={e => setSort(e.target.value)}><option value="title">Titre / Saga</option><option value="author">Auteur</option><option value="rating">Note</option><option value="end_date">Date de fin</option></select></label></div>}
    <div className="results-summary"><span><b>{filtered.length}</b> {filtered.length > 1 ? 'livres' : 'livre'}{search ? ` pour « ${search} »` : ''}</span><button onClick={() => { setStatus('all'); setPossession('all'); setGenre('all'); setSearch('') }}><Filter size={13} /> Réinitialiser</button></div>
    {filtered.length === 0 ? <div className="empty-library"><span className="empty-icon"><BookOpen size={26} /></span><h3>Cette étagère attend vos histoires.</h3><p>Ajoutez un premier livre ou modifiez vos filtres.</p><button className="button primary" onClick={onAdd}><Plus size={16} /> Ajouter un livre</button></div> :
      mode === 'grid' ? <div className="cover-grid">{filtered.map(item => <button className="cover-grid-card" key={item.id} onClick={() => onOpen(item)}>
        <span className="cover-grid-image"><BookCover item={item} /></span>
        <b className="cover-grid-title">{formatBookHeading(item.book)}</b>
        <span className="cover-grid-author">{item.book.author || 'Auteur inconnu'}</span>
        <span className="cover-grid-footer"><StatusBadge status={item.status} /><span>{item.rating ? `${item.rating}★` : ''}</span></span>
      </button>)}</div> :
      mode === 'cards' ? <div className="detailed-card-grid">{filtered.map(item => {
        const pages = getBookTotalPages(item)
        return <button className="detailed-book-card" key={item.id} onClick={() => onOpen(item)}>
          <BookCover item={item} />
          <span className="detailed-book-content">
            <span className="detailed-card-top"><StatusBadge status={item.status} /><StarRating rating={item.rating} /></span>
            <b className="detailed-book-title">{formatBookHeading(item.book)}</b>
            <i className="detailed-book-byline">{item.book.author || 'Auteur inconnu'}</i>
            <span className="detailed-book-synopsis">{item.book.synopsis || 'Aucun résumé renseigné.'}</span>
            <span className="detailed-book-meta">
              <span>{pages ? `${pages} pages` : 'Pages —'}</span>
              <span>{possessionShortLabel[item.possession]}</span>
              <span>{item.book.genre || 'Genre —'}</span>
              <span>{item.end_date ? `Lu le ${dateNumeric(item.end_date)}` : '—'}</span>
            </span>
          </span>
        </button>
      })}</div> :
        <div className="table-wrap"><table><thead><tr><th>Titre</th><th>Auteur</th><th>Statut</th><th>Possession</th><th>Pages</th><th>Note</th><th>Fin</th></tr></thead><tbody>{filtered.map(item => {
          const pages = getBookTotalPages(item)
          return <tr key={item.id} onClick={() => onOpen(item)}><td><span className="table-title"><b>{formatBookHeading(item.book)}</b></span></td><td>{item.book.author || '—'}</td><td><StatusBadge status={item.status} /></td><td className="table-possession">{possessionShortLabel[item.possession]}</td><td>{pages || '—'}</td><td><StarRating rating={item.rating} /></td><td>{dateNumeric(item.end_date)}</td></tr>
        })}</tbody></table></div>}
    <button className="fab-add" aria-label="Ajouter un livre" onClick={onAdd}><Plus size={23} /><span>Ajouter un livre</span></button>
  </>
}

function BookDetail({
  item, speed, authorOptions, genreOptions, formatOptions, publisherOptions, onClose, onUpdate, onAddEdition, onUpdateEdition, onDeleteEdition, onAddSession, onUpdateSession, onDeleteSession, onDelete, onUploadCover, error, onClearError,
}: {
  item: UserBook
  speed: number
  authorOptions: string[]
  genreOptions: string[]
  formatOptions: string[]
  publisherOptions: string[]
  onClose: () => void
  onUpdate: (item: UserBook, patch: UserBookPatch) => Promise<boolean>
  onAddEdition: (item: UserBook, edition: Omit<BookEdition, 'id' | 'book_id' | 'created_at'>) => Promise<boolean>
  onUpdateEdition: (item: UserBook, editionId: string, patch: Partial<BookEdition>) => Promise<boolean>
  onDeleteEdition: (item: UserBook, editionId: string) => Promise<boolean>
  onAddSession: (item: UserBook, data: Omit<ReadingSession, 'id' | 'user_book_id'>) => Promise<boolean>
  onUpdateSession: (item: UserBook, sessionId: string, patch: Partial<ReadingSession>) => Promise<boolean>
  onDeleteSession: (item: UserBook, sessionId: string) => Promise<boolean>
  onDelete: (item: UserBook) => Promise<boolean>
  onUploadCover: (file: File, bookId?: string) => Promise<string>
  error: string
  onClearError: () => void
}) {
  const [pages, setPages] = useState(item.pages_read || 0)
  const [rating, setRating] = useState(item.rating || 0)
  const [comments, setComments] = useState(item.comments || '')
  const [purchaseDate, setPurchaseDate] = useState(item.purchase_date || '')
  const [busy, setBusy] = useState(false)
  const [coverUploading, setCoverUploading] = useState(false)
  const [edUploading, setEdUploading] = useState(false)
  const [coverError, setCoverError] = useState('')
  const [showNewEdition, setShowNewEdition] = useState(false)
  const [editingEdId, setEditingEdId] = useState<string | null>(null)
  const [editEdDraft, setEditEdDraft] = useState({ name: '', ean: '', page_count: '' as string, format: formatOptions[0] || 'Broché', publisher: '', cover_url: '', has_sprayed_edges: false })
  const [newEd, setNewEd] = useState({ name: '', ean: '', page_count: '' as string, format: formatOptions[0] || 'Broché', publisher: '', cover_url: '', has_sprayed_edges: false })
  const [bookDraft, setBookDraft] = useState<EditableBookFields>({
    title: item.book.title || '',
    author: item.book.author || '',
    ean: item.book.ean || '',
    publisher: item.book.publisher || '',
    page_count: item.book.page_count ?? null,
    format: item.book.format || '',
    has_sprayed_edges: Boolean(item.book.has_sprayed_edges),
    genre: item.book.genre || '',
    series_name: item.book.series_name || '',
    series_position: item.book.series_position ?? null,
    synopsis: item.book.synopsis || '',
    cover_url: item.book.cover_url || '',
  })
  const sessions = sortSessions(item.reading_sessions)
  const availableCovers = getAvailableCovers(item.book)
  const activeCover = getBookDisplayCover(item)
  const total = getBookTotalPages(item)
  const percent = total ? Math.min(100, Math.round(pages / total * 100)) : 0
  const save = async (patch: Partial<UserBook>) => { setBusy(true); await onUpdate(item, patch); setBusy(false) }
  const setBookField = <K extends keyof EditableBookFields>(key: K, value: EditableBookFields[K]) => {
    setBookDraft(current => ({ ...current, [key]: value }))
  }
  const importCover = async (file: File) => {
    setCoverUploading(true)
    setCoverError('')
    try {
      const url = await onUploadCover(file, item.book.id)
      setBookField('cover_url', url)
    } catch (caught) {
      setCoverError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setCoverUploading(false)
    }
  }
  const importEditionCover = async (file: File, target: 'new' | 'edit') => {
    setEdUploading(true)
    setCoverError('')
    try {
      const url = await onUploadCover(file, item.book.id)
      if (target === 'new') setNewEd(v => ({ ...v, cover_url: url }))
      else setEditEdDraft(v => ({ ...v, cover_url: url }))
    } catch (caught) {
      setCoverError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setEdUploading(false)
    }
  }
  const addManualSession = async () => {
    const defaultEd = item.book.editions?.[0]
    setBusy(true)
    await onAddSession(item, {
      edition_id: defaultEd?.id || null,
      start_date: null,
      end_date: null,
      pages_read: 0,
      format: defaultEd?.format || null,
    })
    setBusy(false)
  }
  const startReread = async () => {
    const todayIso = new Date().toISOString().slice(0, 10)
    const defaultEd = item.book.editions?.[0]
    setBusy(true)
    setPages(0)
    await onAddSession(item, {
      edition_id: defaultEd?.id || null,
      start_date: todayIso,
      end_date: null,
      pages_read: 0,
      format: defaultEd?.format || null,
    })
    setBusy(false)
  }
  const submitNewEdition = async () => {
    if (!newEd.name && !newEd.ean && !newEd.cover_url && !newEd.publisher && !newEd.page_count) return
    setBusy(true)
    const ok = await onAddEdition(item, {
      name: newEd.name,
      ean: newEd.ean,
      page_count: newEd.page_count ? Number(newEd.page_count) : null,
      format: newEd.format,
      publisher: newEd.publisher,
      cover_url: newEd.cover_url,
      has_sprayed_edges: newEd.has_sprayed_edges,
    })
    setBusy(false)
    if (ok) {
      setNewEd({ name: '', ean: '', page_count: '', format: formatOptions[0] || 'Broché', publisher: '', cover_url: '', has_sprayed_edges: false })
      setShowNewEdition(false)
    }
  }
  const saveBookDetails = async () => {
    setBusy(true)
    const saved = await onUpdate(item, {
      purchase_date: purchaseDate || null,
      comments,
      book: {
        title: bookDraft.title.trim() || item.book.title,
        author: bookDraft.author?.trim() || null,
        ean: bookDraft.ean?.trim() || null,
        publisher: bookDraft.publisher?.trim() || null,
        page_count: bookDraft.page_count,
        format: bookDraft.format?.trim() || null,
        has_sprayed_edges: Boolean(bookDraft.has_sprayed_edges),
        genre: bookDraft.genre?.trim() || null,
        series_name: bookDraft.series_name?.trim() || null,
        series_position: bookDraft.series_position,
        synopsis: bookDraft.synopsis?.trim() || null,
        cover_url: bookDraft.cover_url?.trim() || null,
      },
    })
    setBusy(false)
    if (saved) setBookDraft(current => ({
      ...current,
      title: current.title.trim() || item.book.title,
      author: current.author?.trim() || '',
      ean: current.ean?.trim() || '',
      publisher: current.publisher?.trim() || '',
      format: current.format?.trim() || '',
      genre: current.genre?.trim() || '',
      series_name: current.series_name?.trim() || '',
      synopsis: current.synopsis?.trim() || '',
    }))
  }
  const removeFromLibrary = async () => {
    if (!window.confirm('Voulez-vous vraiment retirer ce livre de votre bibliothèque ?')) return
    setBusy(true)
    const deleted = await onDelete(item)
    setBusy(false)
    if (deleted) onClose()
  }
  const updatePages = (value: number) => {
    const next = Math.max(0, Math.min(total || Number.MAX_SAFE_INTEGER, value))
    setPages(next)
    const todayIso = new Date().toISOString().slice(0, 10)
    const latestSession = sessions[sessions.length - 1]
    if (total && next >= total) {
      const doneDate = latestSession?.end_date || item.end_date || todayIso
      if (latestSession) {
        void onUpdateSession(item, latestSession.id, { pages_read: total, end_date: doneDate })
      } else {
        const completedStatus: Status = sessions.filter(s => s.end_date).length >= 1 ? 'relu' : 'lu'
        void save({ pages_read: total, status: completedStatus, end_date: doneDate })
      }
    } else {
      if (latestSession && !latestSession.end_date) {
        void onUpdateSession(item, latestSession.id, { pages_read: next, start_date: latestSession.start_date || todayIso })
      } else {
        void save({
          pages_read: next,
          status: next > 0 && (item.status === 'a_lire' || item.status === 'wishlist') ? 'en_cours' : item.status,
          start_date: next > 0 ? item.start_date || todayIso : item.start_date,
        })
      }
    }
  }
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}><section className="detail-panel" role="dialog" aria-modal="true" aria-label={`Fiche de ${item.book.title}`}>
    <div className="detail-head"><button className="icon-button" onClick={onClose}><ArrowLeft size={19} /></button><span className="eyebrow">FICHE LIVRE</span><button className="icon-button" onClick={onClose} aria-label="Fermer"><X size={19} /></button></div>
    <div className="detail-hero"><BookCover item={item} /><div><span className={`status-pill ${item.status}`}>{statusLabel[item.status]}</span><h2>{bookDraft.title || item.book.title}</h2><p>{bookDraft.author || item.book.author || 'Auteur inconnu'}</p><span className="detail-series">{bookDraft.series_name ? `${bookDraft.series_name}${bookDraft.series_position ? ` · Tome ${bookDraft.series_position}` : ''}` : bookDraft.genre || 'Un livre à découvrir'}</span></div></div>
    <div className="detail-content">
      <div className="detail-progress"><div className="section-heading"><div><span className="eyebrow">VOTRE AVANCÉE</span><h3>{percent}% parcouru</h3></div><span className="detail-page-count">{Math.min(pages, total || pages)} <small>/ {total || '—'} pages</small></span></div><div className="progress-track"><span style={{ width: `${percent}%` }} /></div><input type="range" min="0" max={total || Math.max(100, pages)} value={Math.min(pages, total || pages)} onChange={e => setPages(Number(e.target.value))} onMouseUp={e => updatePages(Number((e.target as HTMLInputElement).value))} onTouchEnd={e => updatePages(Number((e.target as HTMLInputElement).value))} aria-label="Pages lues" /><div className="page-controls"><span>Page <input type="number" min="0" max={total || undefined} value={pages} onChange={e => setPages(Number(e.target.value))} onBlur={() => updatePages(pages)} />{total ? ` sur ${total}` : ''}</span><button onClick={() => updatePages(pages + 10)}><Plus size={14} /> 10 pages</button></div></div>
      <div className="detail-fields">
        <label>Mon statut<select value={item.status} onChange={e => void save({ status: e.target.value as Status, start_date: e.target.value === 'en_cours' ? item.start_date || new Date().toISOString().slice(0, 10) : item.start_date, end_date: e.target.value === 'lu' || e.target.value === 'relu' ? item.end_date || new Date().toISOString().slice(0, 10) : item.end_date })}>{Object.entries(statusLabel).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label>
        <label>Dans ma bibliothèque<select value={item.possession} onChange={e => {
          const nextPossession = e.target.value as Possession
          const nextStatus = nextPossession === 'desire'
            ? 'wishlist'
            : nextPossession === 'commande'
              ? 'commande'
              : (item.status === 'wishlist' ? 'a_lire' : item.status)
          void save({ possession: nextPossession, status: nextStatus })
        }}>{Object.entries(possessionLabel).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label>
      </div>

      {/* Historique des lectures */}
      <section className="book-edit-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.65rem' }}>
          <span className="eyebrow">HISTORIQUE DES LECTURES ({sessions.length})</span>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button type="button" className="button soft-button" style={{ padding: '0.4rem 0.75rem', fontSize: '0.82rem' }} onClick={() => void addManualSession()} disabled={busy}>
              <Plus size={14} /> Ajouter une lecture
            </button>
            {sessions.length > 0 && (
              <button type="button" className="button soft-button" style={{ padding: '0.4rem 0.75rem', fontSize: '0.82rem' }} onClick={() => void startReread()} disabled={busy}>
                <RotateCcw size={14} /> Commencer une relecture
              </button>
            )}
          </div>
        </div>
        {sessions.length === 0 ? (
          <p className="muted" style={{ fontSize: '0.88rem', margin: 0 }}>Aucune session enregistrée pour l’instant.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {sessions.map((s, idx) => (
              <div key={s.id} className="session-row-card">
                <div className="session-row-top">
                  <b style={{ fontSize: '0.8rem', paddingBottom: '0.45rem' }}>#{idx + 1}</b>
                  <label style={{ fontSize: '0.75rem', flex: 1, minWidth: 0 }}>Édition
                    <select
                      style={{ width: '100%', minWidth: 0 }}
                      value={s.edition_id || ''}
                      onChange={e => {
                        const nextEditionId = e.target.value || null
                        const chosenEdition = (item.book.editions ?? []).find(ed => ed.id === nextEditionId)
                        void onUpdateSession(item, s.id, {
                          edition_id: nextEditionId,
                          format: chosenEdition?.format || s.format || null,
                        })
                      }}
                    >
                      <option value="">{(item.book.editions ?? []).length ? '— Choisir une édition —' : 'Aucune édition'}</option>
                      {(item.book.editions ?? []).map(ed => (
                        <option key={ed.id} value={ed.id}>{getEditionLabel(ed)}</option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Supprimer cette session"
                    onClick={() => { if (window.confirm('Supprimer cette lecture de l’historique ?')) void onDeleteSession(item, s.id) }}
                  >
                    <X size={15} />
                  </button>
                </div>
                <div className="session-row-dates">
                  <label style={{ fontSize: '0.75rem', minWidth: 0 }}>Début
                    <input type="date" style={{ width: '100%', minWidth: 0 }} value={s.start_date || ''} onChange={e => void onUpdateSession(item, s.id, { start_date: e.target.value || null })} />
                  </label>
                  <label style={{ fontSize: '0.75rem', minWidth: 0 }}>Fin
                    <input type="date" style={{ width: '100%', minWidth: 0 }} value={s.end_date || ''} onChange={e => void onUpdateSession(item, s.id, { end_date: e.target.value || null })} />
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sélecteur de couverture & Éditions / EAN */}
      <section className="book-edit-section">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.65rem' }}>
          <span className="eyebrow">COUVERTURE & ÉDITIONS ({(item.book.editions ?? []).length})</span>
          <button type="button" className="button soft-button" style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem' }} onClick={() => setShowNewEdition(v => !v)}>
            <Plus size={14} /> Ajouter une édition / EAN
          </button>
        </div>

        {coverError && <p className="cover-upload-error" role="alert" style={{ marginBottom: '0.5rem' }}>{coverError}</p>}

        {availableCovers.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', paddingBottom: '0.6rem' }}>
            {availableCovers.map(c => {
              const isSelected = activeCover === c.url
              return (
                <button
                  key={c.url}
                  type="button"
                  onClick={() => void save({ selected_cover_url: c.url })}
                  style={{
                    border: isSelected ? '2px solid var(--accent, #8c5a5c)' : '2px solid transparent',
                    borderRadius: '8px',
                    padding: '2px',
                    background: 'transparent',
                    cursor: 'pointer',
                    flex: '0 0 auto',
                    textAlign: 'center',
                    width: '74px',
                  }}
                  title={c.label}
                >
                  <img src={c.url} alt={c.label} style={{ width: '66px', height: '98px', objectFit: 'cover', borderRadius: '6px', display: 'block' }} />
                  <small style={{ display: 'block', fontSize: '0.65rem', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{isSelected ? '✓ Choisie' : c.label}</small>
                </button>
              )
            })}
          </div>
        )}

        {showNewEdition && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginTop: '0.5rem', marginBottom: '0.75rem', padding: '0.75rem', borderRadius: '10px', background: 'rgba(0,0,0,0.03)' }}>
            <label style={{ gridColumn: '1 / -1', fontSize: '0.78rem' }}>Nom de l’édition
              <input value={newEd.name} onChange={e => setNewEd(v => ({ ...v, name: e.target.value }))} placeholder="Ex : Collector Fnac, Édition reliée, Poche…" />
            </label>
            <label style={{ fontSize: '0.78rem' }}>EAN / ISBN
              <input value={newEd.ean} onChange={e => setNewEd(v => ({ ...v, ean: e.target.value }))} placeholder="978…" />
            </label>
            <label style={{ fontSize: '0.78rem' }}>Nombre de pages
              <input type="number" min="1" value={newEd.page_count} onChange={e => setNewEd(v => ({ ...v, page_count: e.target.value }))} placeholder="Ex : 480" />
            </label>
            <label style={{ fontSize: '0.78rem' }}>Format
              <select value={newEd.format} onChange={e => setNewEd(v => ({ ...v, format: e.target.value }))}>
                {formatOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
              </select>
            </label>
            <label style={{ fontSize: '0.78rem' }}>Éditeur
              <input list="trope-publishers-list" value={newEd.publisher} onChange={e => setNewEd(v => ({ ...v, publisher: e.target.value }))} placeholder="Maison d’édition" />
            </label>
            <div style={{ gridColumn: '1 / -1', fontSize: '0.78rem', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
              <span>Image de couverture</span>
              <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                <label className="button soft-button" style={{ padding: '0.35rem 0.6rem', fontSize: '0.75rem', cursor: edUploading ? 'wait' : 'pointer', margin: 0, flexShrink: 0 }}>
                  {edUploading ? <LoaderCircle size={13} className="spin" /> : <Upload size={13} />}
                  <span>Importer</span>
                  <input type="file" accept="image/*" style={{ display: 'none' }} disabled={edUploading} onChange={e => {
                    const file = e.currentTarget.files?.[0]
                    e.currentTarget.value = ''
                    if (file) void importEditionCover(file, 'new')
                  }} />
                </label>
                <input value={newEd.cover_url} onChange={e => setNewEd(v => ({ ...v, cover_url: e.target.value }))} placeholder="ou URL https://…" style={{ minWidth: 0, flex: 1 }} />
              </div>
            </div>
            <label style={{ gridColumn: '1 / -1', flexDirection: 'row', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', cursor: 'pointer' }}>
              <input type="checkbox" style={{ width: 'auto', margin: 0 }} checked={newEd.has_sprayed_edges} onChange={e => setNewEd(v => ({ ...v, has_sprayed_edges: e.target.checked }))} />
              Édition avec jaspage
            </label>
            <button type="button" className="button primary" style={{ gridColumn: '1 / -1' }} onClick={() => void submitNewEdition()} disabled={busy || edUploading}>
              Enregistrer cette édition
            </button>
          </div>
        )}

        {(item.book.editions ?? []).length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '0.6rem', marginTop: '0.5rem' }}>
            {(item.book.editions ?? []).map(ed => (
              <div
                key={ed.id}
                style={{
                  padding: '0.6rem 0.7rem',
                  borderRadius: '12px',
                  background: 'rgba(0,0,0,0.03)',
                  fontSize: '0.8rem',
                  gridColumn: editingEdId === ed.id ? '1 / -1' : undefined,
                }}
              >
                {editingEdId === ed.id ? (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
                    <label style={{ gridColumn: '1 / -1', fontSize: '0.75rem' }}>Nom de l’édition
                      <input value={editEdDraft.name} onChange={e => setEditEdDraft(v => ({ ...v, name: e.target.value }))} placeholder="Collector, Poche, Relié…" />
                    </label>
                    <label style={{ fontSize: '0.75rem' }}>EAN / ISBN
                      <input value={editEdDraft.ean} onChange={e => setEditEdDraft(v => ({ ...v, ean: e.target.value }))} />
                    </label>
                    <label style={{ fontSize: '0.75rem' }}>Nombre de pages
                      <input type="number" min="1" value={editEdDraft.page_count} onChange={e => setEditEdDraft(v => ({ ...v, page_count: e.target.value }))} placeholder="Ex : 480" />
                    </label>
                    <label style={{ fontSize: '0.75rem' }}>Format
                      <select value={editEdDraft.format} onChange={e => setEditEdDraft(v => ({ ...v, format: e.target.value }))}>
                        {formatOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                    </label>
                    <label style={{ fontSize: '0.75rem' }}>Éditeur
                      <input list="trope-publishers-list" value={editEdDraft.publisher} onChange={e => setEditEdDraft(v => ({ ...v, publisher: e.target.value }))} />
                    </label>
                    <div style={{ gridColumn: '1 / -1', fontSize: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <span>Image de couverture</span>
                      <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                        <label className="button soft-button" style={{ padding: '0.3rem 0.55rem', fontSize: '0.75rem', cursor: edUploading ? 'wait' : 'pointer', margin: 0, flexShrink: 0 }}>
                          {edUploading ? <LoaderCircle size={13} className="spin" /> : <Upload size={13} />}
                          <span>Importer</span>
                          <input type="file" accept="image/*" style={{ display: 'none' }} disabled={edUploading} onChange={e => {
                            const file = e.currentTarget.files?.[0]
                            e.currentTarget.value = ''
                            if (file) void importEditionCover(file, 'edit')
                          }} />
                        </label>
                        <input value={editEdDraft.cover_url} onChange={e => setEditEdDraft(v => ({ ...v, cover_url: e.target.value }))} placeholder="ou URL https://…" style={{ minWidth: 0, flex: 1 }} />
                      </div>
                    </div>
                    <label style={{ gridColumn: '1 / -1', flexDirection: 'row', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', cursor: 'pointer' }}>
                      <input type="checkbox" style={{ width: 'auto', margin: 0 }} checked={editEdDraft.has_sprayed_edges} onChange={e => setEditEdDraft(v => ({ ...v, has_sprayed_edges: e.target.checked }))} />
                      Édition avec jaspage
                    </label>
                    <div style={{ gridColumn: '1 / -1', display: 'flex', gap: '0.45rem', justifyContent: 'flex-end' }}>
                      <button type="button" className="button soft-button" style={{ padding: '0.3rem 0.65rem', fontSize: '0.78rem' }} onClick={() => setEditingEdId(null)}>Annuler</button>
                      <button type="button" className="button primary" style={{ padding: '0.3rem 0.7rem', fontSize: '0.78rem' }} disabled={busy || edUploading} onClick={async () => {
                        setBusy(true)
                        const ok = await onUpdateEdition(item, ed.id, {
                          name: editEdDraft.name,
                          ean: editEdDraft.ean,
                          page_count: editEdDraft.page_count ? Number(editEdDraft.page_count) : null,
                          format: editEdDraft.format,
                          publisher: editEdDraft.publisher,
                          cover_url: editEdDraft.cover_url,
                          has_sprayed_edges: editEdDraft.has_sprayed_edges,
                        })
                        setBusy(false)
                        if (ok) setEditingEdId(null)
                      }}>Enregistrer</button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    {ed.cover_url ? (
                      <img
                        src={ed.cover_url}
                        alt={ed.name || ed.format || 'Édition'}
                        style={{ width: '42px', height: '62px', objectFit: 'cover', borderRadius: '6px', flexShrink: 0, cursor: 'pointer', border: activeCover === ed.cover_url ? '2px solid var(--accent, #8c5a5c)' : '1px solid rgba(0,0,0,0.08)' }}
                        onClick={() => void save({ selected_cover_url: ed.cover_url })}
                        title="Cliquez pour choisir cette couverture"
                      />
                    ) : (
                      <div style={{ width: '42px', height: '62px', borderRadius: '6px', background: 'rgba(0,0,0,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, opacity: 0.45 }}>
                        <BookOpen size={16} />
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <b style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ed.name?.trim() || ed.format || 'Édition'}</b>
                      <div style={{ opacity: 0.75, fontSize: '0.72rem', lineHeight: 1.3 }}>
                        {[ed.format, ed.publisher, ed.page_count ? `${ed.page_count} p.` : null, ed.has_sprayed_edges ? 'Jaspage' : null, ed.ean || 'Sans EAN'].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', flexShrink: 0 }}>
                      <button type="button" className="icon-button" aria-label="Modifier cette édition" onClick={() => {
                        setEditingEdId(ed.id)
                        setEditEdDraft({
                          name: ed.name || '',
                          ean: ed.ean || '',
                          page_count: ed.page_count != null ? String(ed.page_count) : '',
                          format: ed.format || formatOptions[0] || 'Broché',
                          publisher: ed.publisher || '',
                          cover_url: ed.cover_url || '',
                          has_sprayed_edges: Boolean(ed.has_sprayed_edges),
                        })
                      }}>
                        <PenLine size={14} />
                      </button>
                      <button type="button" className="icon-button" aria-label="Supprimer cette édition" onClick={() => {
                        if (window.confirm('Supprimer cette édition ?')) void onDeleteEdition(item, ed.id)
                      }}>
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="detail-rating"><div><span className="eyebrow">VOTRE NOTE</span><div className="star-picker">{[1, 2, 3, 4, 5].map(value => <button key={value} onClick={() => { setRating(value === rating ? 0 : value); void save({ rating: value === rating ? null : value }) }} aria-label={`Noter ${value} sur 5`}><Star size={24} fill={value <= rating ? 'currentColor' : 'none'} /></button>)}</div></div><span className="rating-hint">{rating ? `${rating} / 5` : 'Votre avis compte'}</span></div>
      <label className="comment-label">Quelques mots sur cette lecture<textarea rows={3} value={comments} onChange={e => setComments(e.target.value)} onBlur={() => { if (comments !== (item.comments || '')) void save({ comments }) }} placeholder="Une émotion, une citation, un souvenir…" /></label>
      <section className="book-edit-section">
        <span className="eyebrow">INFORMATIONS DU LIVRE</span>
        {error && <div className="book-edit-error" role="alert"><span>{error}</span><button type="button" onClick={onClearError} aria-label="Fermer le message d’erreur"><X size={14} /></button></div>}
        <div className="book-edit-grid">
          <label className="book-edit-wide">Titre<input value={bookDraft.title} onChange={e => setBookField('title', e.target.value)} /></label>
          <label className="book-edit-wide">Auteur
            <input list="trope-authors-list" value={bookDraft.author || ''} onChange={e => setBookField('author', e.target.value)} placeholder="Tapez pour chercher ou créer…" />
            <datalist id="trope-authors-list">{authorOptions.map(name => <option key={name} value={name} />)}</datalist>
          </label>
          <label>Genre
            <input list="trope-genres-list" value={bookDraft.genre || ''} onChange={e => setBookField('genre', e.target.value)} placeholder="Tapez pour chercher ou créer…" />
            <datalist id="trope-genres-list">{genreOptions.map(name => <option key={name} value={name} />)}</datalist>
          </label>
          <label>Maison d’édition
            <input list="trope-publishers-list" value={bookDraft.publisher || ''} onChange={e => setBookField('publisher', e.target.value)} placeholder="Tapez pour chercher ou créer…" />
            <datalist id="trope-publishers-list">{publisherOptions.map(name => <option key={name} value={name} />)}</datalist>
          </label>
          <label>Saga<input value={bookDraft.series_name || ''} onChange={e => setBookField('series_name', e.target.value)} /></label>
          <label>Numéro de tome<input type="number" min="1" step="0.5" value={bookDraft.series_position ?? ''} onChange={e => setBookField('series_position', e.target.value ? Number(e.target.value) : null)} /></label>
          <label className="book-edit-wide">Synopsis / Résumé<textarea rows={4} value={bookDraft.synopsis || ''} onChange={e => setBookField('synopsis', e.target.value)} placeholder="Résumé du livre…" /></label>
        </div>
        <CoverEditor
          coverUrl={bookDraft.cover_url || ''}
          onUrlChange={value => setBookField('cover_url', value)}
          onFileSelected={file => void importCover(file)}
          uploading={coverUploading}
          error={coverError}
        />
        <button type="button" className="button primary book-edit-save" onClick={() => void saveBookDetails()} disabled={busy || coverUploading}>
          {busy ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />} Enregistrer toutes les modifications
        </button>
      </section>
      <section className="book-edit-section">
        <span className="eyebrow">ACHAT</span>
        <div className="book-edit-grid">
          <label>Acheté le<input type="date" value={purchaseDate} onChange={e => { setPurchaseDate(e.target.value); void save({ purchase_date: e.target.value || null }) }} /></label>
        </div>
      </section>
      <section className="book-facts"><span className="eyebrow">À PROPOS DE VOTRE LECTURE</span><div><span>Pages restantes</span><b>{total ? Math.max(0, total - pages) : '—'}</b></div><div><span>Temps de lecture restant</span><b>{hoursLabel(Math.max(0, total - pages), speed)}</b></div><div><span>Débutée le</span><b>{dateValue(item.start_date || null)}</b></div><div><span>Terminée le</span><b>{dateValue(item.end_date || null)}</b></div><div><span>Acheté le</span><b>{dateValue(purchaseDate || null)}</b></div></section>
      <button className="delete-book-button" onClick={() => void removeFromLibrary()} disabled={busy}><X size={15} /> Supprimer de ma bibliothèque</button>
      {busy && <span className="detail-saving"><LoaderCircle size={13} className="spin" /> Enregistrement…</span>}
    </div>
  </section></div>
}

function AddBookModal({
  authorOptions, genreOptions, formatOptions, publisherOptions, onClose, onAdd, onSearchCatalog, onUploadCover,
}: {
  authorOptions: string[]
  genreOptions: string[]
  formatOptions: string[]
  publisherOptions: string[]
  onClose: () => void
  onAdd: (book: Book, data: Partial<UserBook>, editionName?: string) => Promise<UserBook | null>
  onSearchCatalog: (query: string) => Promise<Book[]>
  onUploadCover: (file: File, bookId?: string) => Promise<string>
}) {
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [scanning, setScanning] = useState(false)
  const [searchResults, setSearchResults] = useState<Book[]>([])
  const [book, setBook] = useState<Book>({
    id: '',
    title: '',
    author: '',
    ean: '',
    page_count: null,
    cover_url: '',
    publisher: '',
    genre: '',
    synopsis: '',
    format: '',
    has_sprayed_edges: false,
    series_name: '',
    series_position: null,
    editions: [],
  })
  const [editionName, setEditionName] = useState('')
  const [privateData, setPrivateData] = useState<Partial<UserBook>>({
    status: 'a_lire',
    possession: 'possede',
    pages_read: 0,
    rating: null,
    start_date: '',
    end_date: '',
    purchase_date: '',
    comments: '',
  })
  const [busy, setBusy] = useState(false)
  const [coverUploading, setCoverUploading] = useState(false)
  const [coverError, setCoverError] = useState('')
  const [message, setMessage] = useState('')

  const setField = (key: keyof Book, value: string | boolean) => setBook(current => ({
    ...current,
    [key]: key === 'page_count' || key === 'series_position' ? (value ? Number(value) : null) : value,
  }))

  const searchInTrope = useCallback(async (raw: string) => {
    const clean = raw.trim()
    if (!clean) {
      setSearchResults([])
      setMessage('')
      return
    }
    setSearching(true)
    setMessage('')
    try {
      const results = await onSearchCatalog(clean)
      if (!results.length) {
        setSearchResults([])
        setMessage('Ce livre n’est pas encore dans le catalogue Trope. Vous pouvez le saisir ci-dessous.')
      } else {
        setSearchResults(results)
        setMessage(
          `${results.length} livre${results.length > 1 ? 's' : ''} trouvé${results.length > 1 ? 's' : ''} dans Trope — cliquez dessus pour préremplir la fiche.`
        )
      }
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setSearching(false)
    }
  }, [onSearchCatalog])

  useEffect(() => {
    const clean = query.trim()
    if (clean.length < 2) {
      setSearchResults([])
      setMessage('')
      return
    }
    const timer = window.setTimeout(() => {
      void searchInTrope(clean)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [query, searchInTrope])

  const selectResult = (found: Book) => {
    const firstEd = found.editions?.[0]
    setBook({
      id: found.id,
      title: found.title || '',
      author: found.author || '',
      ean: found.ean || firstEd?.ean || '',
      page_count: found.page_count ?? firstEd?.page_count ?? null,
      cover_url: found.cover_url || firstEd?.cover_url || '',
      publisher: found.publisher || firstEd?.publisher || '',
      genre: found.genre || '',
      synopsis: found.synopsis || '',
      format: found.format || firstEd?.format || '',
      has_sprayed_edges: Boolean(found.has_sprayed_edges ?? firstEd?.has_sprayed_edges),
      series_name: found.series_name || '',
      series_position: found.series_position ?? null,
      editions: found.editions ?? [],
    })
    setEditionName(firstEd?.name || '')
    setSearchResults([])
    setMessage('Fiche Trope chargée — vérifiez les sections ci-dessous avant d’ajouter.')
  }

  const importCover = async (file: File) => {
    setCoverUploading(true)
    setCoverError('')
    try {
      setField('cover_url', await onUploadCover(file, book.id || undefined))
    } catch (caught) {
      setCoverError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setCoverUploading(false)
    }
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (coverUploading) return
    if (!book.title.trim()) { setMessage('Le titre est obligatoire.'); return }
    setBusy(true); setMessage('')
    const saved = await onAdd({ ...book, title: book.title.trim() }, privateData, editionName)
    setBusy(false)
    if (saved) onClose()
    else setMessage('Ce livre est déjà dans votre bibliothèque.')
  }

  return (
    <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <form className="add-modal" onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="add-title">
        <div className="modal-head">
          <div>
            <span className="eyebrow">UNE NOUVELLE HISTOIRE</span>
            <h2 id="add-title">Ajouter un livre</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Fermer"><X size={19} /></button>
        </div>

        {/* Barre de recherche catalogue */}
        <div className="google-search">
          <Search size={17} />
          <input
            value={query}
            onChange={e => {
              setQuery(e.target.value)
              if (!e.target.value.trim()) {
                setSearchResults([])
                setMessage('')
              }
            }}
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void searchInTrope(query)
              }
            }}
            placeholder="Rechercher par titre, auteur, saga ou EAN…"
          />
          <button
            type="button"
            onClick={() => setScanning(true)}
            aria-label="Scanner un code-barres EAN"
            title="Scanner un code-barres EAN"
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '0 0.65rem' }}
          >
            <Camera size={17} />
          </button>
          <button type="button" onClick={() => void searchInTrope(query)} disabled={searching}>
            {searching ? <LoaderCircle size={16} className="spin" /> : 'Rechercher'}
          </button>
        </div>

        {searchResults.length > 0 && (
          <div className="search-results" role="listbox" aria-label="Livres déjà dans Trope">
            {searchResults.map(result => (
              <button key={result.id} type="button" className="search-result-option" role="option" aria-selected="false" onClick={() => selectResult(result)}>
                <span className="search-result-cover">
                  <BookOpen size={18} />
                  {result.cover_url && <img src={result.cover_url} alt="" onError={event => { event.currentTarget.style.display = 'none' }} />}
                </span>
                <span className="search-result-info">
                  <b>{formatBookHeading(result)}</b>
                  <span>{result.author || 'Auteur inconnu'}</span>
                  <small>{result.page_count ? `${result.page_count} pages` : ''}{result.editions?.length ? ` · ${result.editions.length} édition(s)` : ''}</small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        )}

        <p className="search-note">Recherche par titre/auteur/saga en priorité, puis par scan ou saisie d’EAN.</p>
        {message && <p className="form-message add-message">{message}</p>}

        {/* SECTION 1 : INFOS GLOBALES DU LIVRE */}
        <section className="book-edit-section">
          <span className="eyebrow">1 · INFORMATIONS GLOBALES DU LIVRE</span>
          <div className="form-grid" style={{ marginTop: '0.65rem' }}>
            <label className="span-2">Titre *
              <input required value={book.title} onChange={e => setField('title', e.target.value)} placeholder="Le nom du livre" />
            </label>
            <label>Auteur
              <input list="trope-add-authors-list" value={book.author || ''} onChange={e => setField('author', e.target.value)} placeholder="Auteur·rice" />
              <datalist id="trope-add-authors-list">{authorOptions.map(name => <option key={name} value={name} />)}</datalist>
            </label>
            <label>Genre
              <input list="trope-add-genres-list" value={book.genre || ''} onChange={e => setField('genre', e.target.value)} placeholder="Genre littéraire" />
              <datalist id="trope-add-genres-list">{genreOptions.map(name => <option key={name} value={name} />)}</datalist>
            </label>
            <label>Série / Saga
              <input value={book.series_name || ''} onChange={e => setField('series_name', e.target.value)} placeholder="Nom de la saga" />
            </label>
            <label>Numéro de tome
              <input type="number" min="1" step="0.5" value={book.series_position ?? ''} onChange={e => setField('series_position', e.target.value)} placeholder="Ex : 1" />
            </label>
            <label className="span-2">Synopsis / Résumé
              <textarea rows={3} value={book.synopsis || ''} onChange={e => setField('synopsis', e.target.value)} placeholder="Résumé du livre…" />
            </label>
          </div>
        </section>

        {/* SECTION 2 : POSSESSION & STATUT */}
        <section className="book-edit-section">
          <span className="eyebrow">2 · POSSESSION &amp; STATUT</span>
          <div className="form-grid" style={{ marginTop: '0.65rem' }}>
            <label>Possession
              <select value={privateData.possession} onChange={e => {
                const nextPossession = e.target.value as Possession
                setPrivateData(v => ({
                  ...v,
                  possession: nextPossession,
                  status: nextPossession === 'desire'
                    ? 'wishlist'
                    : nextPossession === 'commande'
                      ? 'commande'
                      : (v.status === 'wishlist' ? 'a_lire' : v.status),
                }))
              }}>
                {Object.entries(possessionLabel).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
              </select>
            </label>
            <label>Statut
              <select value={privateData.status} onChange={e => setPrivateData(v => ({ ...v, status: e.target.value as Status }))}>
                {Object.entries(statusLabel).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
              </select>
            </label>
            <label>Date d’achat
              <input type="date" value={privateData.purchase_date || ''} onChange={e => setPrivateData(v => ({ ...v, purchase_date: e.target.value }))} />
            </label>
            <label>Ma note
              <select value={privateData.rating ?? ''} onChange={e => setPrivateData(v => ({ ...v, rating: e.target.value ? Number(e.target.value) : null }))}>
                <option value="">Pas encore noté</option>
                {[1, 2, 3, 4, 5].map(value => <option key={value} value={value}>{value} étoile{value > 1 ? 's' : ''}</option>)}
              </select>
            </label>
            <label className="span-2">Commentaire
              <textarea rows={2} value={privateData.comments || ''} onChange={e => setPrivateData(v => ({ ...v, comments: e.target.value }))} placeholder="Pourquoi ce livre vous tente ?" />
            </label>
          </div>
        </section>

        {/* SECTION 3 : ÉDITION & COUVERTURE */}
        <section className="book-edit-section">
          <span className="eyebrow">3 · ÉDITION &amp; COUVERTURE</span>
          <div className="form-grid" style={{ marginTop: '0.65rem' }}>
            <label className="span-2">Nom de l’édition
              <input value={editionName} onChange={e => setEditionName(e.target.value)} placeholder="Ex : Collector Fnac, Broché jaspage, Poche…" />
            </label>
            <label>Format
              <select value={book.format || ''} onChange={e => setField('format', e.target.value)}>
                <option value="">Non précisé</option>
                {formatOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
              </select>
            </label>
            <label>Éditeur
              <input list="trope-add-publishers-list" value={book.publisher || ''} onChange={e => setField('publisher', e.target.value)} placeholder="Maison d’édition" />
              <datalist id="trope-add-publishers-list">{publisherOptions.map(name => <option key={name} value={name} />)}</datalist>
            </label>
            <label>EAN / ISBN
              <input value={book.ean || ''} onChange={e => setField('ean', e.target.value)} placeholder="978…" />
            </label>
            <label>Nombre de pages
              <input type="number" min="1" value={book.page_count || ''} onChange={e => setField('page_count', e.target.value)} placeholder="Ex : 480" />
            </label>
            <label className="span-2" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.55rem', cursor: 'pointer', padding: '0.2rem 0' }}>
              <input type="checkbox" style={{ width: 'auto', margin: 0 }} checked={Boolean(book.has_sprayed_edges)} onChange={e => setField('has_sprayed_edges', e.target.checked)} />
              <span>Édition avec jaspage</span>
            </label>
          </div>
          <div style={{ marginTop: '0.5rem' }}>
            <CoverEditor
              coverUrl={book.cover_url || ''}
              onUrlChange={value => setField('cover_url', value)}
              onFileSelected={file => void importCover(file)}
              uploading={coverUploading}
              error={coverError}
            />
          </div>
        </section>

        {/* SECTION 4 : SESSION DE LECTURE */}
        <section className="book-edit-section">
          <span className="eyebrow">4 · SESSION DE LECTURE</span>
          <div className="form-grid" style={{ marginTop: '0.65rem' }}>
            <label>Début de lecture
              <input type="date" value={privateData.start_date || ''} onChange={e => setPrivateData(v => ({ ...v, start_date: e.target.value }))} />
            </label>
            <label>Fin de lecture
              <input type="date" value={privateData.end_date || ''} onChange={e => setPrivateData(v => ({ ...v, end_date: e.target.value }))} />
            </label>
            <label className="span-2">Pages lues
              <input type="number" min="0" value={privateData.pages_read ?? 0} onChange={e => setPrivateData(v => ({ ...v, pages_read: Number(e.target.value) || 0 }))} />
            </label>
          </div>
        </section>

        <div className="modal-actions">
          <button type="button" className="button soft-button" onClick={onClose}>Annuler</button>
          <button className="button primary" disabled={busy || coverUploading}>
            {busy ? <LoaderCircle size={16} className="spin" /> : <Plus size={17} />} Ajouter à ma bibliothèque
          </button>
        </div>

        {scanning && (
          <BarcodeScannerModal
            onClose={() => setScanning(false)}
            onDetected={ean => {
              setScanning(false)
              setQuery(ean)
              setBook(current => ({ ...current, ean }))
              void searchInTrope(ean)
            }}
          />
        )}
      </form>
    </div>
  )
}

function BarcodeScannerModal({
  onDetected,
  onClose,
}: {
  onDetected: (ean: string) => void
  onClose: () => void
}) {
  const [scanError, setScanError] = useState('')
  const videoRef = useCallback((video: HTMLVideoElement | null) => {
    if (!video) return
    let stream: MediaStream | null = null
    let frameId = 0
    let stopped = false

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setScanError('La caméra n’est pas accessible sur ce navigateur.')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        })
        if (stopped) {
          stream.getTracks().forEach(t => t.stop())
          return
        }
        video.srcObject = stream
        await video.play()

        const BarcodeDetectorCtor = (window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => {
            detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string }>>
          }
        }).BarcodeDetector

        if (!BarcodeDetectorCtor) {
          setScanError(
            'Le scan direct n’est pas supporté nativement par ce navigateur (ex : Safari iOS ancien). Utilisez Chrome/Edge ou saisissez l’EAN manuellement.'
          )
          return
        }

        const detector = new BarcodeDetectorCtor({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'],
        })

        const scanLoop = async () => {
          if (stopped) return
          if (video.readyState >= 2) {
            try {
              const codes = await detector.detect(video)
              const raw = codes[0]?.rawValue?.replace(/[\s-]/g, '')
              if (raw && /^\d{8,13}$/.test(raw)) {
                stopped = true
                stream?.getTracks().forEach(t => t.stop())
                onDetected(raw)
                return
              }
            } catch {
              // Ignorer les erreurs ponctuelles d'analyse d'image
            }
          }
          frameId = window.requestAnimationFrame(() => void scanLoop())
        }
        frameId = window.requestAnimationFrame(() => void scanLoop())
      } catch {
        setScanError('Impossible d’ouvrir la caméra. Vérifiez les autorisations du navigateur.')
      }
    }

    void start()

    return () => {
      stopped = true
      if (frameId) window.cancelAnimationFrame(frameId)
      stream?.getTracks().forEach(t => t.stop())
    }
  }, [onDetected])

  return (
    <div
      className="modal-backdrop"
      style={{ zIndex: 1200 }}
      onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="add-modal" style={{ maxWidth: '420px', textAlign: 'center' }} role="dialog" aria-modal="true" aria-label="Scanner un code-barres EAN">
        <div className="modal-head">
          <div>
            <span className="eyebrow">SCAN EAN / ISBN</span>
            <h2 style={{ margin: 0 }}>Scanner un livre</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Fermer">
            <X size={19} />
          </button>
        </div>

        <div style={{ position: 'relative', borderRadius: '14px', overflow: 'hidden', background: '#111', aspectRatio: '4 / 3', marginTop: '0.5rem' }}>
          <video ref={videoRef} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          <div
            style={{
              position: 'absolute',
              inset: '20% 12%',
              border: '2px solid rgba(255,255,255,0.85)',
              borderRadius: '10px',
              boxShadow: '0 0 0 9999px rgba(0,0,0,0.35)',
              pointerEvents: 'none',
            }}
          />
        </div>

        {scanError ? (
          <p className="cover-upload-error" role="alert" style={{ marginTop: '0.75rem' }}>{scanError}</p>
        ) : (
          <p className="muted" style={{ fontSize: '0.88rem', marginTop: '0.75rem' }}>
            Placez le code-barres EAN du livre dans le cadre.
          </p>
        )}

        <button type="button" className="button soft-button full-width" style={{ marginTop: '0.75rem' }} onClick={onClose}>
          Annuler
        </button>
      </div>
    </div>
  )
}

function CoverEditor({ coverUrl, onUrlChange, onFileSelected, uploading, error }: { coverUrl: string; onUrlChange: (url: string) => void; onFileSelected: (file: File) => void; uploading: boolean; error: string }) {
  return <section className="cover-editor" aria-label="Couverture">
    <div className="cover-editor-preview">
      <span><BookOpen size={22} />{coverUrl ? 'Aperçu indisponible' : 'Aucune couverture'}</span>
      {coverUrl && <img src={coverUrl} alt="Aperçu de la couverture" onError={event => { event.currentTarget.style.display = 'none' }} />}
    </div>
    <div className="cover-editor-controls">
      <span className="eyebrow">COUVERTURE</span>
      <label className="cover-upload-button">
        <Plus size={15} /> {uploading ? 'Import en cours…' : 'Importer une image'}
        <input type="file" accept="image/*" disabled={uploading} onChange={event => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) onFileSelected(file)
        }} />
      </label>
      <label className="cover-url-field">Ou coller l’URL d’une image
        <input type="url" value={coverUrl} onChange={event => onUrlChange(event.target.value)} placeholder="https://…" />
      </label>
      {error && <p className="cover-upload-error" role="alert">{error}</p>}
    </div>
  </section>
}

function SettingsPage({
  profile,
  userEmail,
  onSave,
  onUploadAvatar,
  onImportCsv,
  onLogout,
  demo,
}: {
  profile: Profile
  userEmail: string
  onSave: (profile: Profile) => Promise<void>
  onUploadAvatar: (file: File) => Promise<string>
  onImportCsv: (file: File) => Promise<{ imported: number; skipped: number }>
  onLogout: () => void
  demo: boolean
}) {
  const [values, setValues] = useState(profile)
  const [saved, setSaved] = useState(false)
  const [avatarUploading, setAvatarUploading] = useState(false)
  const [avatarError, setAvatarError] = useState('')

  const [newEmail, setNewEmail] = useState(userEmail)
  const [emailBusy, setEmailBusy] = useState(false)
  const [emailMessage, setEmailMessage] = useState('')

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwdBusy, setPwdBusy] = useState(false)
  const [pwdMessage, setPwdMessage] = useState('')

  const [importing, setImporting] = useState(false)
  const [importMessage, setImportMessage] = useState('')

  useEffect(() => {
    setValues(profile)
  }, [profile])

  const submitProfile = async (event: FormEvent) => {
    event.preventDefault()
    await onSave(values)
    setSaved(true)
    window.setTimeout(() => setSaved(false), 2200)
  }

  const handleAvatarFile = async (file: File) => {
    setAvatarUploading(true)
    setAvatarError('')
    try {
      const url = await onUploadAvatar(file)
      const next = { ...values, avatar_url: url }
      setValues(next)
      await onSave(next)
    } catch (caught) {
      setAvatarError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setAvatarUploading(false)
    }
  }

  const handleUpdateEmail = async () => {
    if (!supabase || demo) {
      setEmailMessage('Non disponible en mode démo.')
      return
    }
    const clean = newEmail.trim()
    if (!clean || clean === userEmail) return
    setEmailBusy(true)
    setEmailMessage('')
    const { error } = await supabase.auth.updateUser(
      { email: clean },
      { emailRedirectTo: window.location.origin }
    )
    setEmailBusy(false)
    if (error) setEmailMessage(`Erreur : ${error.message}`)
    else setEmailMessage('Un lien de confirmation a été envoyé. Validez-le sur votre ancienne et votre nouvelle adresse e-mail si nécessaire.')
  }

  const handleUpdatePassword = async () => {
    if (!supabase || demo) {
      setPwdMessage('Non disponible en mode démo.')
      return
    }
    if (newPassword.length < 6) {
      setPwdMessage('Le mot de passe doit contenir au moins 6 caractères.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPwdMessage('Les deux mots de passe ne correspondent pas.')
      return
    }
    setPwdBusy(true)
    setPwdMessage('')
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    setPwdBusy(false)
    if (error) setPwdMessage(`Erreur : ${error.message}`)
    else {
      setNewPassword('')
      setConfirmPassword('')
      setPwdMessage('Votre mot de passe a bien été modifié.')
    }
  }

  const handleCsvFile = async (file: File) => {
    setImporting(true)
    setImportMessage('')
    try {
      const result = await onImportCsv(file)
      setImportMessage(`${result.imported} livre${result.imported > 1 ? 's' : ''} importé${result.imported > 1 ? 's' : ''} avec succès${result.skipped ? ` (${result.skipped} doublon${result.skipped > 1 ? 's' : ''} ignoré${result.skipped > 1 ? 's' : ''})` : ''}.`)
    } catch (caught) {
      setImportMessage(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="settings-page">
      <div className="settings-title">
        <span className="eyebrow">VOTRE ESPACE, À VOTRE RYTHME</span>
        <h1>Paramètres</h1>
        <p>Quelques repères pour un suivi qui vous ressemble.</p>
      </div>

      <div className="settings-layout">
        <aside className="settings-aside">
          <div className="profile-avatar" style={{ overflow: 'hidden', position: 'relative' }}>
            {values.avatar_url ? (
              <img src={values.avatar_url} alt="Photo de profil" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              (values.first_name || 'L').slice(0, 1).toUpperCase()
            )}
          </div>
          <b>{values.username ? `@${values.username}` : `${values.first_name} ${values.last_name || ''}`.trim()}</b>
          <small>{userEmail || (demo ? 'Mode découverte' : 'Votre carnet personnel')}</small>

          <label className="button soft-button" style={{ marginTop: '0.75rem', fontSize: '0.8rem', padding: '0.4rem 0.75rem', cursor: avatarUploading ? 'wait' : 'pointer' }}>
            {avatarUploading ? <LoaderCircle size={14} className="spin" /> : <Upload size={14} />}
            <span>{avatarUploading ? 'Import…' : 'Changer la photo'}</span>
            <input
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              disabled={avatarUploading}
              onChange={event => {
                const file = event.currentTarget.files?.[0]
                event.currentTarget.value = ''
                if (file) void handleAvatarFile(file)
              }}
            />
          </label>
          {avatarError && <p className="cover-upload-error" style={{ fontSize: '0.75rem', marginTop: '0.4rem' }}>{avatarError}</p>}

          <div className="settings-menu active" style={{ marginTop: '1rem' }}><UserRound size={16} /> Mon profil</div>
          <button className="settings-menu logout-link" onClick={onLogout}><LogOut size={16} /> Se déconnecter</button>
        </aside>

        <form className="settings-form" onSubmit={submitProfile}>
          <div className="settings-form-head">
            <div>
              <h2>Données personnelles</h2>
              <p>Votre identité et vos coordonnées.</p>
            </div>
            <span className="settings-form-icon"><PenLine size={19} /></span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
            <label>Prénom
              <input required maxLength={50} value={values.first_name} onChange={e => setValues(v => ({ ...v, first_name: e.target.value }))} placeholder="Camille" />
            </label>
            <label>Nom
              <input maxLength={60} value={values.last_name || ''} onChange={e => setValues(v => ({ ...v, last_name: e.target.value }))} placeholder="Dupont" />
            </label>
          </div>
          <label>Pseudo
            <input maxLength={40} value={values.username || ''} onChange={e => setValues(v => ({ ...v, username: e.target.value }))} placeholder="camille_lit" />
          </label>

          <div className="settings-divider" />
          <span className="eyebrow">MES REPÈRES DE LECTURE</span>
          <label>Mon objectif annuel
            <div className="input-suffix">
              <input required type="number" min="1" max="365" value={values.annual_goal} onChange={e => setValues(v => ({ ...v, annual_goal: Number(e.target.value) }))} />
              <span>livres / an</span>
            </div>
            <small>Une intention, pas une obligation. Vous pourrez la modifier quand vous le souhaitez.</small>
          </label>
          <label>Ma vitesse de lecture
            <div className="input-suffix">
              <input required type="number" min="1" max="500" value={values.reading_speed_pages_per_hour} onChange={e => setValues(v => ({ ...v, reading_speed_pages_per_hour: Number(e.target.value) }))} />
              <span>pages / heure</span>
            </div>
            <small>Cette estimation sert à calculer le temps de lecture restant.</small>
          </label>

          <div className="settings-divider" />
          <span className="eyebrow">CONFIDENTIALITÉ &amp; PARTAGE AVEC MES AMIS</span>
          <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              style={{ width: 'auto', margin: 0 }}
              checked={values.share_readings ?? true}
              onChange={e => setValues(v => ({ ...v, share_readings: e.target.checked }))}
            />
            <span>Partager mes lectures (en cours et terminées) avec mes amis acceptés</span>
          </label>
          <label style={{ flexDirection: 'row', alignItems: 'center', gap: '0.6rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              style={{ width: 'auto', margin: 0 }}
              checked={values.share_stats ?? true}
              onChange={e => setValues(v => ({ ...v, share_stats: e.target.checked }))}
            />
            <span>Partager mes statistiques du mois et de l’année avec mes amis acceptés</span>
          </label>

          <button className="button primary settings-save" type="submit">
            {saved ? <Check size={17} /> : null}
            {saved ? 'Enregistré' : 'Enregistrer mes préférences'}
          </button>

          <div className="settings-divider" />
          <span className="eyebrow">ADRESSE E-MAIL & MOT DE PASSE</span>

          <label>Adresse e-mail
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <input type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} style={{ flex: 1, minWidth: '200px' }} />
              <button type="button" className="button soft-button" disabled={emailBusy || !newEmail.trim() || newEmail.trim() === userEmail} onClick={() => void handleUpdateEmail()}>
                {emailBusy ? <LoaderCircle size={15} className="spin" /> : 'Mettre à jour'}
              </button>
            </div>
            {emailMessage && <small style={{ display: 'block', marginTop: '0.35rem', color: 'var(--accent, #8c5a5c)' }}>{emailMessage}</small>}
          </label>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', marginTop: '0.5rem' }}>
            <label>Nouveau mot de passe
              <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="6 caractères minimum" autoComplete="new-password" />
            </label>
            <label>Confirmer le mot de passe
              <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Répéter le mot de passe" autoComplete="new-password" />
            </label>
          </div>
          <button type="button" className="button soft-button" style={{ width: 'fit-content' }} disabled={pwdBusy || !newPassword} onClick={() => void handleUpdatePassword()}>
            {pwdBusy ? <LoaderCircle size={15} className="spin" /> : 'Changer le mot de passe'}
          </button>
          {pwdMessage && <p className="form-message" style={{ marginTop: '0.4rem' }}>{pwdMessage}</p>}

          <div className="settings-divider" />
          <span className="eyebrow">IMPORTER UNE BIBLIOTHÈQUE (CSV)</span>
          <p className="muted" style={{ fontSize: '0.9rem', margin: '0.25rem 0 0.75rem' }}>
            Depuis Google Sheets : <b>Fichier &gt; Télécharger &gt; Valeurs séparées par des virgules (.csv)</b>. Colonnes reconnues : titre, saga, auteur, maison, genre, possession, statut, pages, lues, début, fin, format, jaspage, achat, note, résumé, ean, url couverture.
          </p>
          <label className="button soft-button" style={{ cursor: importing ? 'wait' : 'pointer', width: 'fit-content' }}>
            {importing ? <LoaderCircle size={16} className="spin" /> : <Upload size={16} />}
            <span>{importing ? 'Import en cours…' : 'Choisir un fichier CSV'}</span>
            <input type="file" accept=".csv,text/csv" style={{ display: 'none' }} disabled={importing} onChange={event => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (file) void handleCsvFile(file)
            }} />
          </label>
          {importMessage && <p className="form-message" style={{ marginTop: '0.75rem' }}>{importMessage}</p>}
          {demo && <p className="demo-notice"><Sparkles size={15} /> Les modifications sont temporaires en mode démo.</p>}
        </form>
      </div>
    </div>
  )
}

function NewYearGoalModal({
  year,
  currentGoal,
  onSave,
  onClose,
}: {
  year: number
  currentGoal: number
  onSave: (goal: number) => Promise<void>
  onClose: () => void
}) {
  const [goal, setGoal] = useState(currentGoal || 24)
  const [busy, setBusy] = useState(false)
  const presets = [12, 24, 36, 52, 100]

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!goal || goal < 1) return
    setBusy(true)
    await onSave(Math.round(goal))
    setBusy(false)
  }

  const rhythmLabel = (() => {
    if (!goal || goal < 1) return 'Choisissez un nombre de livres'
    if (goal < 12) return `Un joli rythme d’environ ${goal} livre${goal > 1 ? 's' : ''} sur l’année`
    const perMonth = goal / 12
    if (goal === 52) return 'Soit exactement 1 livre par semaine ✨'
    return `Soit environ ${perMonth < 1 ? perMonth.toFixed(1) : Math.round(perMonth)} livre${Math.round(perMonth) > 1 ? 's' : ''} par mois`
  })()

  return (
    <div
      className="modal-backdrop"
      onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <form
        className="add-modal"
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-year-goal-title"
        style={{
          maxWidth: '420px',
          padding: '2rem 1.75rem 1.5rem',
          textAlign: 'center',
          borderRadius: '24px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.25rem' }}>
          <span style={{ width: '32px' }} />
          <span
            style={{
              width: '52px',
              height: '52px',
              borderRadius: '50%',
              background: 'rgba(140, 90, 92, 0.12)',
              color: '#8c5a5c',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Sparkles size={24} />
          </span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Fermer">
            <X size={19} />
          </button>
        </div>

        <span
          className="eyebrow"
          style={{
            display: 'inline-block',
            marginTop: '0.65rem',
            letterSpacing: '0.14em',
            color: '#8c5a5c',
          }}
        >
          BONNE ANNÉE {year}
        </span>

        <h2
          id="new-year-goal-title"
          style={{
            fontSize: '2rem',
            lineHeight: 1.15,
            margin: '0.35rem 0 0.5rem',
          }}
        >
          Votre objectif de lecture
        </h2>

        <p
          className="muted"
          style={{
            fontSize: '0.94rem',
            margin: '0 auto 1.4rem',
            maxWidth: '300px',
            lineHeight: 1.45,
          }}
        >
          Une nouvelle page se tourne. Combien d’histoires aimeriez-vous découvrir en {year} ?
        </p>

        {/* Sélecteur +/- propre */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '1rem',
            padding: '0.45rem 0.65rem',
            borderRadius: '999px',
            background: '#fff',
            border: '1px solid rgba(35, 48, 59, 0.12)',
            boxShadow: '0 6px 20px rgba(35, 48, 59, 0.06)',
          }}
        >
          <button
            type="button"
            onClick={() => setGoal(g => Math.max(1, g - 1))}
            aria-label="Diminuer"
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              border: 'none',
              background: '#f5f0e8',
              color: '#23303b',
              fontSize: '1.25rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            −
          </button>

          <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.35rem', minWidth: '108px', justifyContent: 'center' }}>
            <input
              required
              type="number"
              min="1"
              max="365"
              value={goal}
              onChange={e => setGoal(Number(e.target.value))}
              aria-label={`Objectif ${year}`}
              style={{
                width: '62px',
                border: 'none',
                outline: 'none',
                background: 'transparent',
                textAlign: 'center',
                fontSize: '1.9rem',
                fontWeight: 700,
                color: '#23303b',
                padding: 0,
                boxShadow: 'none',
                MozAppearance: 'textfield',
              }}
            />
            <span style={{ fontSize: '0.88rem', color: '#6b7280', fontWeight: 500 }}>
              livres
            </span>
          </div>

          <button
            type="button"
            onClick={() => setGoal(g => Math.min(365, g + 1))}
            aria-label="Augmenter"
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              border: 'none',
              background: '#f5f0e8',
              color: '#23303b',
              fontSize: '1.25rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            +
          </button>
        </div>

        <p style={{ fontSize: '0.82rem', color: '#8c5a5c', margin: '0.75rem 0 1.1rem', fontWeight: 500 }}>
          {rhythmLabel}
        </p>

        {/* Raccourcis rapides */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
          {presets.map(preset => {
            const active = goal === preset
            return (
              <button
                key={preset}
                type="button"
                onClick={() => setGoal(preset)}
                style={{
                  padding: '0.32rem 0.85rem',
                  borderRadius: '999px',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  border: active ? '1px solid #23303b' : '1px solid rgba(35, 48, 59, 0.14)',
                  background: active ? '#23303b' : 'transparent',
                  color: active ? '#fff' : '#23303b',
                  transition: 'all 0.15s ease',
                }}
              >
                {preset}
              </button>
            )
          })}
        </div>

        <div className="modal-actions" style={{ justifyContent: 'stretch', gap: '0.6rem', borderTop: '1px solid rgba(35, 48, 59, 0.08)', paddingTop: '1.1rem' }}>
          <button
            type="button"
            className="button soft-button"
            onClick={onClose}
            style={{ flex: 1, justifyContent: 'center' }}
          >
            Plus tard
          </button>
          <button
            className="button primary"
            disabled={busy}
            style={{ flex: 1.5, justifyContent: 'center' }}
          >
            {busy ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />}
            C’est parti !
          </button>
        </div>
      </form>
    </div>
  )
}

export default App
