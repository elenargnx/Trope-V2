import { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, Check, Download, Play, RotateCcw, Search, Shuffle, Trophy, X } from 'lucide-react'

type BookSize = 4 | 8 | 16 | 32
type BracketExportFormat = 'story' | 'post' | 'square' | 'landscape'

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
  }, [bracket, exportFormat, exportModalOpen, exportPreviewHeight])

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
                  <strong>TROPE <span>·</span> Book Bracket</strong>
                  <small>Challenge lecture</small>
                </header>
                {champion && (
                  <section className="bracket-export-champion">
                    <span className="bracket-export-cover">
                      <BookOpen size={14} />
                      {getCover(champion) && (
                        <img
                          crossOrigin="anonymous"
                          src={getCover(champion)!}
                          alt=""
                          onError={event => { event.currentTarget.style.display = 'none' }}
                        />
                      )}
                    </span>
                    <span>
                      <small>VAINQUEUR DU TOURNOI</small>
                      <b>{champion.book.title}</b>
                      <em>{champion.book.author || 'Auteur inconnu'}</em>
                    </span>
                    <Trophy size={15} />
                  </section>
                )}
                <div className="bracket-export-rounds">
                  {bracket.rounds.map((round, roundIndex) => (
                    <section className="bracket-export-round" key={roundIndex}>
                      <h3>{roundLabel(roundIndex, bracket.rounds.length)}</h3>
                      <div className="bracket-export-round-matches">
                        {round.map((match, matchIndex) => (
                          <div className="bracket-export-match" key={matchIndex}>
                            {[match.a, match.b].map((id, slotIndex) => {
                              const item = id ? itemById.get(id) : undefined
                              const cover = item ? getCover(item) : null
                              return (
                                <div
                                  className={`bracket-export-slot ${match.winner === id ? 'winner' : ''}`}
                                  key={`${id ?? 'empty'}-${slotIndex}`}
                                >
                                  <span className="bracket-export-cover">
                                    <BookOpen size={9} />
                                    {cover && (
                                      <img
                                        crossOrigin="anonymous"
                                        src={cover}
                                        alt=""
                                        onError={event => { event.currentTarget.style.display = 'none' }}
                                      />
                                    )}
                                  </span>
                                  <span>{item?.book.title || 'En attente'}</span>
                                </div>
                              )
                            })}
                          </div>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
