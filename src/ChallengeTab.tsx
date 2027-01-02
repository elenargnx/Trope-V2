import { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, Check, Download, Play, RotateCcw, Search, Shuffle, Trophy, X } from 'lucide-react'

type BookSize = 4 | 8 | 16 | 32
type BracketExportFormat = 'story' | 'post' | 'square' | 'landscape'
type BracketExportDisplay = 'covers' | 'titles'

const BRACKET_EXPORT_FORMATS = [
  { id: 'story', label: 'Story (9:16)', width: 1080, height: 1920, previewWidth: 360 },
  { id: 'post', label: 'Post Instagram (4:5)', width: 1080, height: 1350, previewWidth: 360 },
  { id: 'square', label: 'Carré (1:1)', width: 1080, height: 1080, previewWidth: 360 },
  { id: 'landscape', label: 'Paysage (16:9)', width: 1920, height: 1080, previewWidth: 480 },
] as const

interface BracketBook {
  id: string
  status: string
  selected_cover_url?: string | null
  book: {
    id: string
    title: string
    author?: string | null
    series_name?: string | null
    cover_url?: string | null
    editions?: Array<{ cover_url?: string | null; page_count?: number | null }>
  }
}

const matchesBookSearch = (item: BracketBook, search: string) => {
  const query = search.trim().toLocaleLowerCase('fr')
  if (!query) return true
  return [item.book.title, item.book.author, item.book.series_name]
    .some(value => value?.toLocaleLowerCase('fr').includes(query))
}

interface Match {
  a: string | null
  b: string | null
  winner: string | null
}

interface SavedBracket {
  size: BookSize
  rounds: Match[][]
}

const STORAGE_KEY = 'trope_book_bracket_v1'

const getCover = (item: BracketBook) =>
  item.selected_cover_url ||
  item.book.cover_url ||
  item.book.editions?.find(e => Boolean(e.cover_url))?.cover_url ||
  null

const roundLabel = (roundIndex: number, totalRounds: number) => {
  const remaining = totalRounds - roundIndex
  if (remaining === 1) return 'Finale'
  if (remaining === 2) return 'Demi-finales'
  if (remaining === 3) return 'Quarts de finale'
  if (remaining === 4) return 'Huitièmes de finale'
  return `Tour ${roundIndex + 1}`
}

const shuffle = <T,>(items: T[]) => {
  const shuffled = [...items]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

const buildRounds = (ids: string[]): Match[][] => {
  const shuffled = shuffle(ids)
  const totalRounds = Math.log2(shuffled.length)
  const rounds: Match[][] = []

  const firstRound: Match[] = []
  for (let i = 0; i < shuffled.length; i += 2) {
    firstRound.push({ a: shuffled[i], b: shuffled[i + 1], winner: null })
  }
  rounds.push(firstRound)

  for (let r = 1; r < totalRounds; r++) {
    const count = shuffled.length / Math.pow(2, r + 1)
    rounds.push(Array.from({ length: count }, () => ({ a: null, b: null, winner: null })))
  }

  return rounds
}

interface ExportTreeNode {
  roundIndex: number
  matchIndex: number
  match: Match
  x: number
  y: number
  width: number
  height: number
}

interface ExportTreeLayout {
  width: number
  height: number
  vertical: boolean
  nodes: ExportTreeNode[]
  connections: string[]
  winner: { x: number; y: number; width: number; height: number } | null
  stageLabels: Array<{ label: string; x: number; width: number }>
}

const buildExportTreeLayout = (
  bracket: SavedBracket,
  width: number,
  height: number,
  vertical: boolean,
  display: BracketExportDisplay,
): ExportTreeLayout => {
  const rounds = bracket.rounds
  const finalRoundIndex = rounds.length - 1
  const nodes: ExportTreeNode[] = []
  const connections: string[] = []
  const stageLabels: ExportTreeLayout['stageLabels'] = []
  let winner: ExportTreeLayout['winner'] = null

  if (vertical) {
    const centerX = width / 2
    const centerY = height / 2
    const finalWidth = Math.min(width * 0.6, 148)
    const finalHeight = Math.min(height * 0.22, 112)
    const outerY = Math.max(22, height * 0.06)
    const finalApproachY = centerY - finalHeight / 2 - 7
    const preFinalRounds = Math.max(1, finalRoundIndex)
    const verticalStep = (finalApproachY - outerY) / Math.max(1, preFinalRounds - 1)
    const nodeHeight = Math.min(52, Math.max(18, verticalStep * 0.72))

    rounds.forEach((round, roundIndex) => {
      round.forEach((match, matchIndex) => {
        if (roundIndex === finalRoundIndex) {
          nodes.push({
            roundIndex,
            matchIndex,
            match,
            x: centerX,
            y: centerY,
            width: finalWidth,
            height: finalHeight,
          })
          return
        }
        const halfCount = round.length / 2
        const isBottom = matchIndex >= halfCount
        const localIndex = isBottom ? matchIndex - halfCount : matchIndex
        const slotWidth = width / halfCount
        const yTop = Math.max(outerY, nodeHeight / 2 + 2) +
          (finalApproachY - Math.max(outerY, nodeHeight / 2 + 2)) *
          (roundIndex / Math.max(1, finalRoundIndex - 1))
        nodes.push({
          roundIndex,
          matchIndex,
          match,
          x: (localIndex + 0.5) * slotWidth,
          y: isBottom ? height - yTop : yTop,
          width: Math.min(slotWidth * 0.86, display === 'covers' ? 104 : 132),
          height: nodeHeight,
        })
      })
    })

    for (let roundIndex = 0; roundIndex < finalRoundIndex; roundIndex++) {
      const sourceRound = nodes.filter(node => node.roundIndex === roundIndex)
      const targetRound = nodes.filter(node => node.roundIndex === roundIndex + 1)
      for (let parentIndex = 0; parentIndex < targetRound.length; parentIndex++) {
        const parent = targetRound[parentIndex]
        const children = sourceRound.slice(parentIndex * 2, parentIndex * 2 + 2)
        for (const child of children) {
          const isBottom = child.matchIndex >= sourceRound.length / 2
          const startY = child.y + (isBottom ? -child.height / 2 : child.height / 2)
          const endY = parent.y + (isBottom ? parent.height / 2 : -parent.height / 2)
          const controlY = (startY + endY) / 2
          connections.push(
            `M ${child.x} ${startY} C ${child.x} ${controlY}, ${parent.x} ${controlY}, ${parent.x} ${endY}`,
          )
        }
      }
    }
  } else {
    const columnWidth = width / (rounds.length + 1)
    const topPadding = 15
    const usableHeight = height - topPadding * 2
    const firstRoundCount = Math.max(1, rounds[0]?.length ?? 1)
    const rowHeight = usableHeight / firstRoundCount
    const nodeHeight = Math.min(56, Math.max(10, rowHeight * 0.82))
    const nodeWidth = Math.min(columnWidth * 0.84, display === 'covers' ? 70 : columnWidth * 0.92)

    rounds.forEach((round, roundIndex) => {
      const matchSpan = Math.pow(2, roundIndex)
      const stageX = (roundIndex + 0.5) * columnWidth
      stageLabels.push({
        label: roundLabel(roundIndex, rounds.length),
        x: stageX,
        width: columnWidth * 0.96,
      })
      round.forEach((match, matchIndex) => {
        const isFinal = roundIndex === finalRoundIndex
        nodes.push({
          roundIndex,
          matchIndex,
          match,
          x: stageX,
          y: topPadding + (matchIndex * matchSpan + matchSpan / 2) * rowHeight,
          width: isFinal ? Math.min(columnWidth, display === 'covers' ? 76 : 86) : nodeWidth,
          height: isFinal ? Math.max(nodeHeight, Math.min(68, usableHeight * 0.34)) : nodeHeight,
        })
      })
    })

    for (let roundIndex = 0; roundIndex < finalRoundIndex; roundIndex++) {
      const sourceRound = nodes.filter(node => node.roundIndex === roundIndex)
      const targetRound = nodes.filter(node => node.roundIndex === roundIndex + 1)
      for (let parentIndex = 0; parentIndex < targetRound.length; parentIndex++) {
        const first = sourceRound[parentIndex * 2]
        const second = sourceRound[parentIndex * 2 + 1]
        const parent = targetRound[parentIndex]
        if (!first || !second || !parent) continue
        const joinX = (first.x + first.width / 2 + parent.x - parent.width / 2) / 2
        const middleY = (first.y + second.y) / 2
        connections.push(
          `M ${first.x + first.width / 2} ${first.y} H ${joinX} M ${second.x + second.width / 2} ${second.y} H ${joinX} M ${joinX} ${middleY} H ${parent.x - parent.width / 2}`,
        )
      }
    }

    const winnerWidth = columnWidth * 0.84
    winner = {
      x: (rounds.length + 0.5) * columnWidth,
      y: height / 2,
      width: winnerWidth,
      height: Math.min(84, usableHeight * 0.78),
    }
    const finalNode = nodes.find(node => node.roundIndex === finalRoundIndex)
    if (finalNode) {
      connections.push(
        `M ${finalNode.x + finalNode.width / 2} ${finalNode.y} H ${winner.x - winner.width / 2}`,
      )
    }
  }

  return { width, height, vertical, nodes, connections, winner, stageLabels }
}

function BracketExportBook({
  bookId,
  itemById,
  display,
}: {
  bookId: string | null
  itemById: Map<string, BracketBook>
  display: BracketExportDisplay
}) {
  const item = bookId ? itemById.get(bookId) : undefined
  const cover = item ? getCover(item) : null
  const title = item?.book.title || 'En attente'

  return (
    <span className={`bracket-export-book ${display} ${item ? '' : 'empty'}`}>
      {display === 'covers' && (
        <span className="bracket-export-book-cover">
          <BookOpen size={11} />
          {cover && (
            <img
              crossOrigin="anonymous"
              src={cover}
              alt=""
              onError={event => { event.currentTarget.style.display = 'none' }}
            />
          )}
        </span>
      )}
      {(display === 'titles' || !cover) && <span className="bracket-export-book-title">{title}</span>}
    </span>
  )
}

export default function ChallengeTab({
  items,
  onStartReading,
  onOpenBook,
}: {
  items: BracketBook[]
  onStartReading: (item: any) => void
  onOpenBook: (item: any) => void
}) {
  const [size, setSize] = useState<BookSize>(8)
  const [mode, setMode] = useState<'random' | 'manual'>('random')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [previewIds, setPreviewIds] = useState<string[] | null>(null)
  const [replacementFor, setReplacementFor] = useState<number | null>(null)
  const [replacementSearch, setReplacementSearch] = useState('')
  const [manualSearch, setManualSearch] = useState('')
  const [exportModalOpen, setExportModalOpen] = useState(false)
  const [exportFormatId, setExportFormatId] = useState<BracketExportFormat>('story')
  const [exportDisplay, setExportDisplay] = useState<BracketExportDisplay>('covers')
  const [exportImage, setExportImage] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)
  const [exportWarning, setExportWarning] = useState<string | null>(null)
  const [isExporting, setIsExporting] = useState(false)
  const exportNodeRef = useRef<HTMLDivElement>(null)
  const [bracket, setBracket] = useState<SavedBracket | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      return raw ? (JSON.parse(raw) as SavedBracket) : null
    } catch {
      return null
    }
  })

  useEffect(() => {
    try {
      if (bracket) localStorage.setItem(STORAGE_KEY, JSON.stringify(bracket))
      else localStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore storage errors
    }
  }, [bracket])

  const palItems = useMemo(() => items.filter(i => i.status === 'a_lire'), [items])
  const itemById = useMemo(() => {
    const map = new Map<string, BracketBook>()
    for (const item of items) map.set(item.id, item)
    return map
  }, [items])
  const manualItems = useMemo(
    () => items.filter(item => matchesBookSearch(item, manualSearch)),
    [items, manualSearch],
  )
  const replacementItems = useMemo(
    () => items.filter(item => !previewIds?.includes(item.id) && matchesBookSearch(item, replacementSearch)),
    [items, previewIds, replacementSearch],
  )

  const toggleManual = (id: string) => {
    setSelectedIds(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id)
      if (prev.length >= size) return prev
      return [...prev, id]
    })
  }

  const startRandom = () => {
    if (palItems.length < size) return
    const chosen = shuffle(palItems)
      .slice(0, size)
      .map(i => i.id)
    setPreviewIds(chosen)
    setReplacementFor(null)
  }

  const startPreview = () => {
    if (!previewIds || previewIds.length !== size || new Set(previewIds).size !== size) return
    setBracket({ size, rounds: buildRounds(previewIds) })
    setPreviewIds(null)
    setReplacementFor(null)
  }

  const replacePreviewBook = (index: number, bookId: string) => {
    setPreviewIds(prev => {
      if (!prev || prev.some((id, i) => i !== index && id === bookId)) return prev
      return prev.map((id, i) => i === index ? bookId : id)
    })
    setReplacementFor(null)
  }

  const downloadBracketImage = () => {
    if (!exportImage) return
    const link = document.createElement('a')
    link.href = exportImage
    link.download = `trope-book-bracket-${exportFormat.id}.png`
    link.click()
  }

  const startManual = () => {
    if (selectedIds.length !== size) return
    setBracket({ size, rounds: buildRounds(selectedIds) })
  }

  const pickWinner = (roundIdx: number, matchIdx: number, winnerId: string) => {
    if (!bracket) return
    const rounds = bracket.rounds.map(r => r.map(m => ({ ...m })))
    rounds[roundIdx][matchIdx].winner = winnerId

    const nextRound = rounds[roundIdx + 1]
    if (nextRound) {
      const nextMatchIdx = Math.floor(matchIdx / 2)
      const slot = matchIdx % 2 === 0 ? 'a' : 'b'
      nextRound[nextMatchIdx][slot] = winnerId
      // Reset downstream winners if a previous choice changed
      for (let r = roundIdx + 1; r < rounds.length; r++) {
        if (r === roundIdx + 1) {
          nextRound[nextMatchIdx].winner = null
        } else {
          for (const m of rounds[r]) m.winner = null
        }
      }
    }

    setBracket({ ...bracket, rounds })
  }

  const championId = bracket
    ? bracket.rounds[bracket.rounds.length - 1]?.[0]?.winner
    : null
  const champion = championId ? itemById.get(championId) : undefined
  const exportFormat = BRACKET_EXPORT_FORMATS.find(format => format.id === exportFormatId) ?? BRACKET_EXPORT_FORMATS[0]
  const exportPreviewHeight = Math.round(exportFormat.previewWidth * exportFormat.height / exportFormat.width)
  const exportHeaderHeight = exportFormatId === 'landscape' ? 32 : 46
  const exportTreeLayout = bracket
    ? buildExportTreeLayout(
      bracket,
      exportFormat.previewWidth - 28,
      exportPreviewHeight - 28 - exportHeaderHeight,
      exportFormatId === 'story' || exportFormatId === 'post',
      exportDisplay,
    )
    : null

  useEffect(() => {
    if (!exportModalOpen || !bracket) return
    const node = exportNodeRef.current
    if (!node) return

    let active = true
    const options = {
      cacheBust: true,
      width: exportFormat.previewWidth,
      height: exportPreviewHeight,
      canvasWidth: exportFormat.width,
      canvasHeight: exportFormat.height,
      pixelRatio: 1,
      skipFonts: true,
    }

    const generatePreview = async () => {
      setIsExporting(true)
      setExportImage(null)
      setExportError(null)
      setExportWarning(null)
      try {
        const { toPng } = await import('html-to-image')
        try {
          const image = await toPng(node, options)
          if (active) setExportImage(image)
        } catch {
          try {
            const image = await toPng(node, {
              ...options,
              filter: element => element.tagName !== 'IMG',
            })
            if (active) {
              setExportImage(image)
              setExportWarning('Certaines couvertures externes n’ont pas pu être intégrées. L’image est prête sans ces couvertures.')
            }
          } catch (error) {
            console.error('Impossible de générer l’image du tournoi.', error)
            if (active) setExportError('La prévisualisation n’a pas pu être générée. Fermez puis rouvrez la fenêtre pour réessayer.')
          }
        }
      } catch (error) {
        console.error('Impossible de charger l’outil d’export du tournoi.', error)
        if (active) setExportError('L’outil d’export n’a pas pu être chargé. Fermez puis rouvrez la fenêtre pour réessayer.')
      } finally {
        if (active) setIsExporting(false)
      }
    }

    void generatePreview()
    return () => { active = false }
  }, [bracket, exportDisplay, exportFormat, exportModalOpen, exportPreviewHeight])

  return (
    <div className="trope-tab-page">
      <div className="trope-tab-header">
        <div>
          <span className="eyebrow">BOOK BRACKET</span>
          <h1>Challenge lecture</h1>
          <p>Faites s’affronter les livres de votre pile à lire pour choisir votre prochaine découverte.</p>
        </div>
        {bracket && previewIds === null && (
          <div className="bracket-header-actions">
            <button
              type="button"
              className="button soft-button"
              onClick={() => setExportModalOpen(true)}
            >
              <Download size={15} /> Télécharger / Partager l’image
            </button>
            <button
              type="button"
              className="button soft-button"
              onClick={() => {
                const participants = bracket.rounds[0]?.flatMap(match => [match.a, match.b])
                  .filter((id): id is string => id !== null) ?? []
                setSize(bracket.size)
                setPreviewIds(participants)
                setReplacementFor(null)
              }}
            >
              <RotateCcw size={15} /> Modifier les participants
            </button>
          </div>
        )}
      </div>

      {previewIds ? (
        <section className="trope-card bracket-preview">
          <div className="bracket-preview-head">
            <div>
              <span className="eyebrow">APERÇU DES PARTICIPANTS</span>
              <h2>Votre tirage est prêt à être ajusté</h2>
              <p>Remplacez les livres que vous souhaitez avant de lancer les duels.</p>
            </div>
            <div className="bracket-preview-actions">
              <button
                type="button"
                className="button soft-button"
                disabled={palItems.length < size}
                onClick={startRandom}
              >
                <Shuffle size={15} /> Retirer un autre tirage
              </button>
              <button
                type="button"
                className="button primary"
                disabled={previewIds.length !== size || new Set(previewIds).size !== size}
                onClick={startPreview}
              >
                <Trophy size={15} /> Démarrer le tournoi
              </button>
              <button
                type="button"
                className="button bracket-cancel"
                onClick={() => {
                  setPreviewIds(null)
                  setReplacementFor(null)
                }}
              >
                Annuler
              </button>
            </div>
          </div>
          <div className="bracket-preview-grid">
            {previewIds.map((id, index) => {
              const item = itemById.get(id)
              if (!item) return null
              const cover = getCover(item)
              return (
                <div key={`${id}-${index}`} className="bracket-preview-card">
                  <div className="bracket-preview-book">
                    <span className="bracket-mini-cover">
                      <BookOpen size={16} />
                      {cover && <img src={cover} alt="" onError={e => { e.currentTarget.style.display = 'none' }} />}
                    </span>
                    <span className="bracket-picker-info">
                      <b>{item.book.title}</b>
                      <small>{item.book.author || 'Auteur inconnu'}</small>
                    </span>
                    <button
                      type="button"
                      className="button bracket-replace-button"
                      onClick={() => {
                        setReplacementFor(index)
                        setReplacementSearch('')
                      }}
                    >
                      Remplacer
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      ) : !bracket ? (
        <section className="trope-card bracket-setup">
          <div className="bracket-setup-row">
            <div>
              <span className="eyebrow">1. FORMAT DU TOURNOI</span>
              <div className="trope-pill-group">
                {([4, 8, 16, 32] as BookSize[]).map(option => (
                  <button
                    key={option}
                    type="button"
                    className={`trope-pill ${size === option ? 'active' : ''}`}
                    onClick={() => {
                      setSize(option)
                      setSelectedIds(prev => prev.slice(0, option))
                    }}
                  >
                    {option} livres
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="eyebrow">2. REMPLISSAGE</span>
              <div className="trope-pill-group">
                <button
                  type="button"
                  className={`trope-pill ${mode === 'random' ? 'active' : ''}`}
                  onClick={() => setMode('random')}
                >
                  <Shuffle size={14} /> Tirage dans ma PAL
                </button>
                <button
                  type="button"
                  className={`trope-pill ${mode === 'manual' ? 'active' : ''}`}
                  onClick={() => setMode('manual')}
                >
                  <Check size={14} /> Sélection manuelle
                </button>
              </div>
            </div>
          </div>

          {mode === 'random' ? (
            <div className="bracket-random-box">
              <p>
                Vous avez <b>{palItems.length}</b> livre{palItems.length > 1 ? 's' : ''} dans votre PAL (statut « À lire »).
              </p>
              {palItems.length < size ? (
                <p className="trope-muted">
                  Il faut au moins {size} livres dans votre PAL pour lancer un tournoi à {size}. Choisissez un format plus petit ou passez en sélection manuelle.
                </p>
              ) : (
                <button type="button" className="button primary" onClick={startRandom}>
                  <Shuffle size={16} /> Lancer le tirage au sort ({size} livres)
                </button>
              )}
            </div>
          ) : (
            <div className="bracket-manual-box">
              <div className="bracket-manual-head">
                <span>
                  Sélectionnés : <b>{selectedIds.length} / {size}</b>
                </span>
                <button
                  type="button"
                  className="button primary"
                  disabled={selectedIds.length !== size}
                  onClick={startManual}
                >
                  <Trophy size={16} /> Démarrer le tournoi
                </button>
              </div>
              <label className="bracket-search">
                <Search size={16} />
                <input
                  type="search"
                  value={manualSearch}
                  onChange={event => setManualSearch(event.target.value)}
                  placeholder="Rechercher un titre, un auteur ou une saga…"
                  aria-label="Rechercher par titre, auteur ou saga"
                />
              </label>
              <div className="bracket-picker-grid">
                {manualItems.map(item => {
                  const selected = selectedIds.includes(item.id)
                  const cover = getCover(item)
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`bracket-picker-card ${selected ? 'selected' : ''}`}
                      onClick={() => toggleManual(item.id)}
                    >
                      <span className="bracket-mini-cover">
                        <BookOpen size={16} />
                        {cover && <img src={cover} alt="" onError={e => { e.currentTarget.style.display = 'none' }} />}
                      </span>
                      <span className="bracket-picker-info">
                        <b>{item.book.title}</b>
                        <small>{item.book.author || 'Auteur inconnu'}</small>
                      </span>
                      {selected && <span className="bracket-check"><Check size={13} /></span>}
                    </button>
                  )
                })}
                {manualItems.length === 0 && <p className="trope-muted">Aucun livre ne correspond à cette recherche.</p>}
              </div>
            </div>
          )}
        </section>
      ) : (
        <>
          {champion && (
            <section className="trope-card bracket-champion">
              <div className="bracket-champion-cover">
                <BookOpen size={28} />
                {getCover(champion) && (
                  <img
                    src={getCover(champion)!}
                    alt=""
                    onError={e => { e.currentTarget.style.display = 'none' }}
                  />
                )}
              </div>
              <div className="bracket-champion-info">
                <span className="eyebrow"><Trophy size={13} /> VAINQUEUR DU TOURNOI</span>
                <h2>{champion.book.title}</h2>
                <p>{champion.book.author || 'Auteur inconnu'}</p>
                <div className="bracket-champion-actions">
                  <button
                    type="button"
                    className="button primary"
                    onClick={() => onStartReading(champion)}
                  >
                    <Play size={15} /> Commencer cette lecture
                  </button>
                  <button
                    type="button"
                    className="button soft-button"
                    onClick={() => onOpenBook(champion)}
                  >
                    Voir la fiche
                  </button>
                </div>
              </div>
            </section>
          )}

          <div className="bracket-board">
            {bracket.rounds.map((round, rIdx) => (
              <div key={rIdx} className="bracket-round">
                <span className="eyebrow">{roundLabel(rIdx, bracket.rounds.length)}</span>
                <div className="bracket-matches">
                  {round.map((match, mIdx) => {
                    const bookA = match.a ? itemById.get(match.a) : undefined
                    const bookB = match.b ? itemById.get(match.b) : undefined
                    return (
                      <div key={mIdx} className="bracket-match">
                        {[bookA, bookB].map((entry, slotIdx) => {
                          if (!entry) {
                            return (
                              <div key={slotIdx} className="bracket-slot empty">
                                En attente…
                              </div>
                            )
                          }
                          const isWinner = match.winner === entry.id
                          const isLoser = match.winner != null && !isWinner
                          const cover = getCover(entry)
                          return (
                            <button
                              key={entry.id}
                              type="button"
                              className={`bracket-slot ${isWinner ? 'winner' : ''} ${isLoser ? 'loser' : ''}`}
                              onClick={() => pickWinner(rIdx, mIdx, entry.id)}
                            >
                              <span className="bracket-slot-cover">
                                <BookOpen size={13} />
                                {cover && <img src={cover} alt="" onError={e => { e.currentTarget.style.display = 'none' }} />}
                              </span>
                              <span className="bracket-slot-title">{entry.book.title}</span>
                              {isWinner && <Trophy size={13} className="bracket-trophy" />}
                            </button>
                          )
                        })}
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {replacementFor !== null && previewIds && (
        <div
          className="bracket-modal-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setReplacementFor(null)
          }}
        >
          <section
            className="bracket-modal bracket-replacement-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bracket-replacement-title"
          >
            <div className="bracket-modal-head">
              <div>
                <span className="eyebrow">MODIFIER LE TIRAGE</span>
                <h2 id="bracket-replacement-title">Choisir un autre livre</h2>
              </div>
              <button
                type="button"
                className="bracket-modal-close"
                aria-label="Fermer"
                onClick={() => setReplacementFor(null)}
              >
                <X size={18} />
              </button>
            </div>
            <label className="bracket-search">
              <Search size={16} />
              <input
                type="search"
                autoFocus
                value={replacementSearch}
                onChange={event => setReplacementSearch(event.target.value)}
                placeholder="Rechercher un titre, un auteur ou une saga…"
                aria-label="Rechercher par titre, auteur ou saga"
              />
            </label>
            <div className="bracket-replacement-results">
              {replacementItems.length ? replacementItems.map(item => {
                const cover = getCover(item)
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="bracket-replacement-option"
                    onClick={() => replacePreviewBook(replacementFor, item.id)}
                  >
                    <span className="bracket-mini-cover">
                      <BookOpen size={16} />
                      {cover && <img src={cover} alt="" onError={event => { event.currentTarget.style.display = 'none' }} />}
                    </span>
                    <span className="bracket-replacement-option-info">
                      <b>{item.book.title}</b>
                      <small>{item.book.author || 'Auteur inconnu'}</small>
                      {item.book.series_name && <small className="bracket-series-name">{item.book.series_name}</small>}
                    </span>
                    <span className="bracket-replacement-choose">Choisir</span>
                  </button>
                )
              }) : (
                <p className="trope-muted">
                  {items.length === previewIds.length
                    ? 'Aucun autre livre disponible dans la bibliothèque.'
                    : 'Aucun livre ne correspond à cette recherche.'}
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {exportModalOpen && bracket && (
        <div
          className="bracket-modal-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setExportModalOpen(false)
          }}
        >
          <section
            className="bracket-modal bracket-export-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bracket-export-title"
          >
            <div className="bracket-modal-head">
              <div>
                <span className="eyebrow">VOTRE TOURNOI EN IMAGE</span>
                <h2 id="bracket-export-title">Photo du Book Bracket</h2>
              </div>
              <button
                type="button"
                className="bracket-modal-close"
                aria-label="Fermer"
                onClick={() => setExportModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="bracket-export-formats" role="group" aria-label="Format de l’image">
              {BRACKET_EXPORT_FORMATS.map(format => (
                <button
                  key={format.id}
                  type="button"
                  className={`bracket-export-format ${exportFormatId === format.id ? 'selected' : ''}`}
                  aria-pressed={exportFormatId === format.id}
                  onClick={() => setExportFormatId(format.id)}
                >
                  <b>{format.label}</b>
                  <small>{format.width} × {format.height}</small>
                </button>
              ))}
            </div>
            <div className="bracket-export-display">
              <span>Affichage</span>
              <div role="group" aria-label="Style du tournoi">
                <button
                  type="button"
                  className={exportDisplay === 'covers' ? 'selected' : ''}
                  aria-pressed={exportDisplay === 'covers'}
                  onClick={() => setExportDisplay('covers')}
                >
                  Couvertures
                </button>
                <button
                  type="button"
                  className={exportDisplay === 'titles' ? 'selected' : ''}
                  aria-pressed={exportDisplay === 'titles'}
                  onClick={() => setExportDisplay('titles')}
                >
                  Titres
                </button>
              </div>
            </div>
            <div className="bracket-export-preview-shell">
              {exportImage ? (
                <img className="bracket-export-preview-image" src={exportImage} alt="Aperçu de l’image du tournoi" />
              ) : (
                <p className="bracket-export-status">
                  {exportError || 'Préparation de l’aperçu…'}
                </p>
              )}
            </div>
            {exportWarning && <p className="bracket-export-warning">{exportWarning}</p>}
            <div className="bracket-export-footer">
              <small>PNG haute qualité · {exportFormat.width} × {exportFormat.height}</small>
              <button
                type="button"
                className="button primary"
                disabled={!exportImage || isExporting}
                onClick={downloadBracketImage}
              >
                <Download size={16} /> Télécharger en PNG
              </button>
            </div>
            <div className="bracket-export-capture" aria-hidden="true">
              <div
                ref={exportNodeRef}
                className={`bracket-export-artboard ${exportFormat.id}`}
                style={{ width: exportFormat.previewWidth, height: exportPreviewHeight }}
              >
                <header className="bracket-export-heading">
                  <div>
                    <small>TROPE · CHALLENGE LECTURE</small>
                    <strong>Book Bracket</strong>
                  </div>
                </header>
                {exportTreeLayout && (
                  <div
                    className={`bracket-export-tree ${exportTreeLayout.vertical ? 'vertical' : 'horizontal'}`}
                    style={{ width: exportTreeLayout.width, height: exportTreeLayout.height }}
                  >
                    <svg
                      className="bracket-export-connectors"
                      viewBox={`0 0 ${exportTreeLayout.width} ${exportTreeLayout.height}`}
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      {exportTreeLayout.connections.map((path, index) => (
                        <path key={index} d={path} />
                      ))}
                    </svg>
                    {exportTreeLayout.stageLabels.map(stage => (
                      <span
                        className="bracket-export-stage-label"
                        key={stage.label}
                        style={{ left: stage.x, width: stage.width }}
                      >
                        {stage.label}
                      </span>
                    ))}
                    {exportTreeLayout.nodes.map(node => {
                      const isFinal = node.roundIndex === bracket.rounds.length - 1
                      return (
                        <div
                          key={`${node.roundIndex}-${node.matchIndex}`}
                          className={`bracket-export-tree-node ${isFinal ? 'is-final' : ''}`}
                          style={{
                            left: node.x,
                            top: node.y,
                            width: node.width,
                            height: node.height,
                          }}
                        >
                          {isFinal ? (
                            <>
                              <span className="bracket-export-final-label">
                                {champion ? 'FINALE · VAINQUEUR' : 'FINALE'}
                              </span>
                              <div className="bracket-export-finalists">
                                <BracketExportBook bookId={node.match.a} itemById={itemById} display={exportDisplay} />
                                <BracketExportBook bookId={node.match.b} itemById={itemById} display={exportDisplay} />
                              </div>
                              {champion && (
                                <div className="bracket-export-final-winner">
                                  <Trophy size={12} />
                                  <BracketExportBook bookId={champion.id} itemById={itemById} display={exportDisplay} />
                                  <strong>{champion.book.title}</strong>
                                </div>
                              )}
                            </>
                          ) : (
                            <>
                              {exportTreeLayout.vertical && (
                                <span className="bracket-export-node-label">
                                  {roundLabel(node.roundIndex, bracket.rounds.length)}
                                </span>
                              )}
                              <div className="bracket-export-tree-books">
                                <BracketExportBook bookId={node.match.a} itemById={itemById} display={exportDisplay} />
                                <BracketExportBook bookId={node.match.b} itemById={itemById} display={exportDisplay} />
                              </div>
                            </>
                          )}
                        </div>
                      )
                    })}
                    {exportTreeLayout.winner && (
                      <div
                        className="bracket-export-winner-node"
                        style={{
                          left: exportTreeLayout.winner.x,
                          top: exportTreeLayout.winner.y,
                          width: exportTreeLayout.winner.width,
                          height: exportTreeLayout.winner.height,
                        }}
                      >
                        <small>VAINQUEUR</small>
                        {champion ? (
                          <>
                            <BracketExportBook bookId={champion.id} itemById={itemById} display={exportDisplay} />
                            <strong>{champion.book.title}</strong>
                          </>
                        ) : <span className="bracket-export-waiting">À venir</span>}
                        <Trophy size={13} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
