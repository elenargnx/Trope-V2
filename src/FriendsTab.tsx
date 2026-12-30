import { useCallback, useEffect, useState } from 'react'
import {
  BookOpen, Check, Clock, LoaderCircle, Search, Trash2, UserCheck, UserPlus, Users, X,
} from 'lucide-react'

interface FriendProfile {
  id: string
  first_name: string
  username?: string | null
  avatar_url?: string | null
  share_readings?: boolean
  share_stats?: boolean
  annual_goal?: number | null
}

interface FriendshipRow {
  id: string
  requester_id: string
  addressee_id: string
  status: 'pending' | 'accepted' | 'declined'
  requester?: FriendProfile | null
  addressee?: FriendProfile | null
}

interface FriendBookRow {
  id: string
  status: string
  start_date?: string | null
  end_date?: string | null
  rating?: number | null
  selected_cover_url?: string | null
  reading_sessions?: Array<{
    id: string
    edition_id?: string | null
    start_date?: string | null
    end_date?: string | null
    pages_read?: number
  }>
  book?: {
    id: string
    title: string
    cover_url?: string | null
    author_ref?: { name?: string } | Array<{ name?: string }> | null
    editions?: Array<{
      id: string
      page_count?: number | null
      cover_url?: string | null
    }>
  } | Array<{
    id: string
    title: string
    cover_url?: string | null
    author_ref?: { name?: string } | Array<{ name?: string }> | null
    editions?: Array<{
      id: string
      page_count?: number | null
      cover_url?: string | null
    }>
  }>
}

interface FriendSummary {
  friendshipId: string
  profile: FriendProfile
  inProgress: Array<{ id: string; title: string; author: string; cover: string | null }>
  recentFinished: Array<{ id: string; title: string; author: string; cover: string | null; endDate: string }>
  statsMonth: number
  statsYear: number
  pagesYear: number
}

const getBookObj = (raw: FriendBookRow['book']) => (Array.isArray(raw) ? raw[0] : raw)

const refName = (ref: unknown): string | null => {
  if (!ref) return null
  if (Array.isArray(ref)) return (ref[0] as { name?: string } | undefined)?.name ?? null
  return (ref as { name?: string }).name ?? null
}

const getBookPages = (
  book: NonNullable<ReturnType<typeof getBookObj>>,
  editionId?: string | null
): number => {
  const editions = book.editions ?? []
  if (editionId) {
    const ed = editions.find(e => e.id === editionId)
    if (ed?.page_count && ed.page_count > 0) return ed.page_count
  }
  return editions.find(e => e.page_count != null && e.page_count > 0)?.page_count ?? 0
}

export default function FriendsTab({
  supabase,
  currentUserId,
  demo = false,
}: {
  supabase: any
  currentUserId?: string
  demo?: boolean
}) {
  const [search, setSearch] = useState('')
  const [searching, setSearching] = useState(false)
  const [results, setResults] = useState<FriendProfile[]>([])
  const [friendships, setFriendships] = useState<FriendshipRow[]>([])
  const [friendsData, setFriendsData] = useState<FriendSummary[]>([])
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth()

  const loadFriendships = useCallback(async () => {
    if (demo || !supabase || !currentUserId) return
    setLoading(true)
    setError('')
    try {
      const { data: rows, error: fErr } = await supabase
        .from('friendships')
        .select(`
          id, requester_id, addressee_id, status,
          requester:profiles!friendships_requester_id_fkey(id, first_name, username, avatar_url, share_readings, share_stats, annual_goal),
          addressee:profiles!friendships_addressee_id_fkey(id, first_name, username, avatar_url, share_readings, share_stats, annual_goal)
        `)
        .or(`requester_id.eq.${currentUserId},addressee_id.eq.${currentUserId}`)
        .order('created_at', { ascending: false })

      if (fErr) {
        setError(fErr.message)
        setLoading(false)
        return
      }

      const list = (rows ?? []) as FriendshipRow[]
      setFriendships(list)

      const accepted = list.filter(f => f.status === 'accepted')
      const summaries: FriendSummary[] = []

      for (const f of accepted) {
        const rawFriend = f.requester_id === currentUserId ? f.addressee : f.requester
        const friend = Array.isArray(rawFriend) ? rawFriend[0] : rawFriend
        if (!friend) continue

        const shouldLoadBooks = friend.share_readings !== false || friend.share_stats !== false
        let rowsBooks: FriendBookRow[] = []

        if (shouldLoadBooks) {
          const { data: bData, error: bErr } = await supabase
            .from('user_books')
            .select(`
              id, status, start_date, end_date, rating, selected_cover_url,
              reading_sessions(id, edition_id, start_date, end_date, pages_read),
              book:books(
                id, title, cover_url,
                author_ref:authors(name),
                editions:book_editions(id, page_count, cover_url)
              )
            `)
            .eq('user_id', friend.id)

          if (bErr) {
            setError(`Erreur lors du chargement des lectures de ${friend.first_name} : ${bErr.message}`)
          }
          rowsBooks = (bData ?? []) as FriendBookRow[]
        }

        const inProgress: FriendSummary['inProgress'] = []
        const recentFinished: FriendSummary['recentFinished'] = []
        let statsMonth = 0
        let statsYear = 0
        let pagesYear = 0

        for (const item of rowsBooks) {
          const b = getBookObj(item.book)
          if (!b) continue
          const authorName = refName(b.author_ref) || 'Auteur inconnu'
          const cover =
            item.selected_cover_url ||
            b.cover_url ||
            b.editions?.find(e => Boolean(e.cover_url))?.cover_url ||
            null

          if (item.status === 'en_cours') {
            inProgress.push({
              id: item.id,
              title: b.title,
              author: authorName,
              cover,
            })
          }

          const sessions = item.reading_sessions ?? []
          const completeSessions = sessions.filter(s => s.start_date && s.end_date)

          if (completeSessions.length > 0) {
            for (const s of completeSessions) {
              const d = new Date(`${s.end_date}T12:00:00`)
              if (Number.isNaN(d.getTime())) continue
              if (d.getFullYear() === currentYear) {
                statsYear++
                pagesYear += (s.pages_read && s.pages_read > 0) ? s.pages_read : getBookPages(b, s.edition_id)
                if (d.getMonth() === currentMonth) statsMonth++
              }
              recentFinished.push({
                id: `${item.id}-${s.id}`,
                title: b.title,
                author: authorName,
                cover,
                endDate: s.end_date!,
              })
            }
          } else if ((item.status === 'lu' || item.status === 'relu') && item.start_date && item.end_date) {
            const d = new Date(`${item.end_date}T12:00:00`)
            if (!Number.isNaN(d.getTime())) {
              if (d.getFullYear() === currentYear) {
                statsYear++
                pagesYear += getBookPages(b)
                if (d.getMonth() === currentMonth) statsMonth++
              }
              recentFinished.push({
                id: item.id,
                title: b.title,
                author: authorName,
                cover,
                endDate: item.end_date,
              })
            }
          }
        }

        recentFinished.sort((a, b) => b.endDate.localeCompare(a.endDate))

        summaries.push({
          friendshipId: f.id,
          profile: friend,
          inProgress,
          recentFinished: recentFinished.slice(0, 6),
          statsMonth,
          statsYear,
          pagesYear,
        })
      }

      setFriendsData(summaries)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [supabase, currentUserId, demo, currentYear, currentMonth])

  useEffect(() => {
    void loadFriendships()
  }, [loadFriendships])

  const searchByUsername = async () => {
    const clean = search.trim().replace(/^@/, '')
    if (!clean || !supabase || !currentUserId) return
    setSearching(true)
    setMessage('')
    setError('')
    const { data, error: sErr } = await supabase
      .from('profiles')
      .select('id, first_name, username, avatar_url, share_readings, share_stats')
      .ilike('username', `%${clean}%`)
      .neq('id', currentUserId)
      .limit(10)

    setSearching(false)
    if (sErr) {
      setError(sErr.message)
      return
    }
    const found = (data ?? []) as FriendProfile[]
    setResults(found)
    if (!found.length) setMessage(`Aucun lecteur trouvé pour « @${clean} ».`)
  }

  const sendRequest = async (targetId: string) => {
    if (!supabase || !currentUserId) return
    setError('')
    setMessage('')
    const { error: insErr } = await supabase
      .from('friendships')
      .insert({ requester_id: currentUserId, addressee_id: targetId, status: 'pending' })
    if (insErr) {
      setError(insErr.code === '23505' ? 'Une demande existe déjà avec ce lecteur.' : insErr.message)
      return
    }
    setMessage('Demande d’ami envoyée !')
    setResults(prev => prev.filter(r => r.id !== targetId))
    void loadFriendships()
  }

  const respondRequest = async (friendshipId: string, status: 'accepted' | 'declined') => {
    if (!supabase) return
    const { error: upErr } = await supabase
      .from('friendships')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', friendshipId)
    if (upErr) setError(upErr.message)
    else void loadFriendships()
  }

  const removeFriendship = async (friendshipId: string) => {
    if (!supabase) return
    const { error: delErr } = await supabase
      .from('friendships')
      .delete()
      .eq('id', friendshipId)
    if (delErr) setError(delErr.message)
    else void loadFriendships()
  }

  const incoming = friendships.filter(f => f.status === 'pending' && f.addressee_id === currentUserId)
  const outgoing = friendships.filter(f => f.status === 'pending' && f.requester_id === currentUserId)

  const getRelationStatus = (profileId: string) => {
    return friendships.find(f => f.requester_id === profileId || f.addressee_id === profileId)
  }

  if (demo) {
    return (
      <div className="trope-tab-page">
        <div className="trope-tab-header">
          <div>
            <span className="eyebrow">CERCLE DE LECTURE</span>
            <h1>Amis</h1>
            <p>Connectez-vous à votre compte pour rechercher des amis par pseudo et suivre leurs lectures.</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="trope-tab-page">
      <div className="trope-tab-header">
        <div>
          <span className="eyebrow">CERCLE DE LECTURE</span>
          <h1>Amis</h1>
          <p>Recherchez vos amis par pseudo, gérez vos demandes et découvrez leurs lectures du moment.</p>
        </div>
      </div>

      {/* Recherche par pseudo */}
      <section className="trope-card" style={{ marginBottom: '1rem' }}>
        <span className="eyebrow">AJOUTER UN AMI</span>
        <div className="google-search" style={{ marginTop: '0.5rem' }}>
          <Search size={17} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void searchByUsername() } }}
            placeholder="Rechercher un pseudo (ex. camille)…"
          />
          <button type="button" onClick={() => void searchByUsername()} disabled={searching}>
            {searching ? <LoaderCircle size={16} className="spin" /> : 'Rechercher'}
          </button>
        </div>
        {error && <p className="cover-upload-error" role="alert">{error}</p>}
        {message && <p className="form-message" style={{ marginTop: '0.5rem' }}>{message}</p>}

        {results.length > 0 && (
          <div style={{ display: 'grid', gap: '0.5rem', marginTop: '0.75rem' }}>
            {results.map(r => {
              const rel = getRelationStatus(r.id)
              return (
                <div key={r.id} className="stats-list-row" style={{ alignItems: 'center' }}>
                  <span>
                    <b>{r.first_name}</b> {r.username ? <small style={{ opacity: 0.7 }}>@{r.username}</small> : null}
                  </span>
                  {!rel ? (
                    <button type="button" className="button primary" onClick={() => void sendRequest(r.id)}>
                      <UserPlus size={14} /> Ajouter
                    </button>
                  ) : rel.status === 'accepted' ? (
                    <span className="stats-badge"><UserCheck size={14} /> Ami</span>
                  ) : (
                    <span className="stats-badge"><Clock size={14} /> En attente</span>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Demandes reçues */}
      {incoming.length > 0 && (
        <section className="trope-card" style={{ marginBottom: '1rem' }}>
          <span className="eyebrow">DEMANDES REÇUES ({incoming.length})</span>
          <div style={{ display: 'grid', gap: '0.6rem', marginTop: '0.6rem' }}>
            {incoming.map(req => {
              const p = Array.isArray(req.requester) ? req.requester[0] : req.requester
              if (!p) return null
              return (
                <div key={req.id} className="stats-list-row" style={{ alignItems: 'center' }}>
                  <span>
                    <b>{p.first_name}</b> {p.username ? <small style={{ opacity: 0.7 }}>@{p.username}</small> : null}
                  </span>
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button type="button" className="button primary" onClick={() => void respondRequest(req.id, 'accepted')}>
                      <Check size={14} /> Accepter
                    </button>
                    <button type="button" className="button soft-button" onClick={() => void respondRequest(req.id, 'declined')}>
                      <X size={14} /> Refuser
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Demandes envoyées */}
      {outgoing.length > 0 && (
        <section className="trope-card" style={{ marginBottom: '1rem' }}>
          <span className="eyebrow">DEMANDES ENVOYÉES ({outgoing.length})</span>
          <div style={{ display: 'grid', gap: '0.5rem', marginTop: '0.6rem' }}>
            {outgoing.map(req => {
              const p = Array.isArray(req.addressee) ? req.addressee[0] : req.addressee
              if (!p) return null
              return (
                <div key={req.id} className="stats-list-row" style={{ alignItems: 'center' }}>
                  <span>
                    <b>{p.first_name}</b> {p.username ? <small style={{ opacity: 0.7 }}>@{p.username}</small> : null}
                  </span>
                  <button type="button" className="button soft-button" onClick={() => void removeFriendship(req.id)}>
                    Annuler
                  </button>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Liste des amis & leurs lectures / stats */}
      <section className="trope-card">
        <div className="stats-card-head">
          <div>
            <span className="eyebrow"><Users size={13} /> MES AMIS ({friendsData.length})</span>
            <h3>Lectures &amp; statistiques</h3>
          </div>
          {loading && <LoaderCircle size={18} className="spin" />}
        </div>

        {friendsData.length === 0 ? (
          <p className="trope-muted" style={{ marginTop: '0.6rem' }}>
            Vous n’avez pas encore d’amis acceptés. Recherchez un pseudo ci-dessus pour envoyer une demande !
          </p>
        ) : (
          <div style={{ display: 'grid', gap: '1rem', marginTop: '0.8rem' }}>
            {friendsData.map(f => (
              <div key={f.friendshipId} className="trope-card" style={{ padding: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <div>
                    <b style={{ fontSize: '1.05rem' }}>{f.profile.first_name}</b>
                    {f.profile.username && (
                      <small style={{ marginLeft: '0.45rem', opacity: 0.7 }}>@{f.profile.username}</small>
                    )}
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    title="Retirer cet ami"
                    onClick={() => void removeFriendship(f.friendshipId)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                {f.profile.share_stats !== false && (
                  <div className="stats-grid-kpi" style={{ marginBottom: '0.85rem' }}>
                    <div className="trope-card stats-kpi">
                      <span className="stat-label">Ce mois-ci</span>
                      <strong>{f.statsMonth}</strong>
                      <small>lecture{f.statsMonth > 1 ? 's' : ''}</small>
                    </div>
                    <div className="trope-card stats-kpi">
                      <span className="stat-label">En {currentYear}</span>
                      <strong>{f.statsYear}</strong>
                      <small>
                        {f.profile.annual_goal ? `/ ${f.profile.annual_goal} objectif` : 'lectures terminées'}
                      </small>
                    </div>
                    <div className="trope-card stats-kpi">
                      <span className="stat-label">Pages ({currentYear})</span>
                      <strong>{f.pagesYear.toLocaleString('fr-FR')}</strong>
                      <small>pages lues</small>
                    </div>
                  </div>
                )}

                {f.profile.share_readings !== false ? (
                  <>
                    {f.inProgress.length > 0 && (
                      <div style={{ marginBottom: '0.75rem' }}>
                        <span className="eyebrow">EN COURS</span>
                        <div className="stats-podium-grid" style={{ marginTop: '0.4rem' }}>
                          {f.inProgress.map(b => (
                            <div key={b.id} className="stats-podium-card">
                              <span className="stats-podium-cover">
                                <BookOpen size={16} />
                                {b.cover && <img src={b.cover} alt="" onError={e => { e.currentTarget.style.display = 'none' }} />}
                              </span>
                              <b>{b.title}</b>
                              <small>{b.author}</small>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {f.recentFinished.length > 0 && (
                      <div>
                        <span className="eyebrow">DERNIÈRES LECTURES TERMINÉES</span>
                        <div className="stats-podium-grid" style={{ marginTop: '0.4rem' }}>
                          {f.recentFinished.map(b => (
                            <div key={b.id} className="stats-podium-card">
                              <span className="stats-podium-cover">
                                <BookOpen size={16} />
                                {b.cover && <img src={b.cover} alt="" onError={e => { e.currentTarget.style.display = 'none' }} />}
                              </span>
                              <b>{b.title}</b>
                              <small>{new Date(`${b.endDate}T12:00:00`).toLocaleDateString('fr-FR')}</small>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {f.inProgress.length === 0 && f.recentFinished.length === 0 && (
                      <p className="trope-muted">Aucune lecture récente partagée.</p>
                    )}
                  </>
                ) : (
                  <p className="trope-muted">Cet ami ne partage pas ses lectures.</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
