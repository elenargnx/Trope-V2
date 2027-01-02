import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Check, Play, RotateCcw, Shuffle, Trophy } from 'lucide-react'

type BookSize = 4 | 8 | 16 | 32

interface BracketBook {
  id: string
  status: string
  selected_cover_url?: string | null
  book: {
    id: string
    title: string
    author?: string | null
    cover_url?: string | null
    editions?: Array<{ cover_url?: string | null; page_count?: number | null }>
  }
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

  return (
    <div className="trope-tab-page">
      <div className="trope-tab-header">
        <div>
          <span className="eyebrow">BOOK BRACKET</span>
          <h1>Challenge lecture</h1>
          <p>Faites s’affronter les livres de votre pile à lire pour choisir votre prochaine découverte.</p>
        </div>
        {bracket && previewIds === null && (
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
              const candidates = items.filter(candidate => !previewIds.includes(candidate.id))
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
                      aria-expanded={replacementFor === index}
                      onClick={() => setReplacementFor(replacementFor === index ? null : index)}
                    >
                      Remplacer
                    </button>
                  </div>
                  {replacementFor === index && (
                    <div className="bracket-replacement-list">
                      {candidates.length ? candidates.map(candidate => {
                        const candidateCover = getCover(candidate)
                        return (
                          <button
                            key={candidate.id}
                            type="button"
                            className="bracket-picker-card"
                            onClick={() => replacePreviewBook(index, candidate.id)}
                          >
                            <span className="bracket-mini-cover">
                              <BookOpen size={16} />
                              {candidateCover && <img src={candidateCover} alt="" onError={e => { e.currentTarget.style.display = 'none' }} />}
                            </span>
                            <span className="bracket-picker-info">
                              <b>{candidate.book.title}</b>
                              <small>{candidate.book.author || 'Auteur inconnu'}</small>
                            </span>
                          </button>
                        )
                      }) : <p className="trope-muted">Aucun autre livre disponible.</p>}
                    </div>
                  )}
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
              <div className="bracket-picker-grid">
                {items.map(item => {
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
    </div>
  )
}
