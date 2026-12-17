import { useEffect, useState } from "react"
import { Button } from "../components/Button"
import { Segmented } from "../components/Segmented"
import { FilterButton } from "../components/FilterButton"
import { IconButton } from "../components/IconButton"
import { LinkButton } from "../components/LinkButton"
import { Icon, Tip, toast, type IconName } from "../ui"
import Media from "./Media"
import { LibFilter, NO_FILTER } from "./shared"
import { download, quotesDoc } from "../exportQuotes"
import { Chip } from "../components/Chip"
import { useActions, useMe, useStore } from "../store"
import {
  materials,
  stories,
  story,
  storyMedia,
  mat,
  storyCover,
  genreOf,
  type Material,
} from "../data"
import { fmt, dt } from "../lib"

type Nav =
  | { v: "menu" }
  | { v: "all" }
  | { v: "favs" }
  | { v: "tags" }
  | { v: "quotes" }
  | { v: "tag"; id: string }
  | { v: "play"; id: string; text: boolean; t?: number; e?: number; prev: Nav }

type TypeFilter = "all" | "video" | "audio" | "text"

const TYPE_LABEL: Record<string, string> = {
  video: "Відео",
  audio: "Аудіо",
  text: "Текст",
}

const TYPE_ICON: Record<string, IconName> = {
  video: "video",
  audio: "audio",
  text: "file",
}

type Props = {
  storySel: string[]
  canScript: boolean
  open: boolean
  onToggle: () => void
  playReq: { id: string; t: number; e: number; n: number } | null
  /** Відкрити сторінку «Сценарії» з цією історією як джерелом. */
  onToScript: (id: string) => void
  onManageTags: () => void
  /** Лише на сторінці «Сценарії»: замість бібліотеки панель показує згенеровані сценарії. */
  scripts?: { openId: string | null; onOpen: (id: string) => void }
}

export function LibPanel(p: Props) {
  const { data } = useMe()
  const { state } = useStore()
  const act = useActions()
  const status = state.settings.storyStatus
  const [nav, setNav] = useState<Nav>({ v: "menu" })
  const [delId, setDelId] = useState("")
  /* відкритий матеріал у drawer: відео, аудіо або текст */
  const [stack, setStack] = useState<Nav[]>([])
  const [type, setType] = useState<TypeFilter>("all")
  const [filter, setFilter] = useState(NO_FILTER)

  useEffect(() => {
    if (p.playReq)
      setStack([{ v: "play", id: p.playReq.id, text: materials.find((m) => m.id === p.playReq!.id)?.kind === "text", t: p.playReq.t, e: p.playReq.e, prev: { v: "menu" } }])
  }, [p.playReq])
  useEffect(() => {
    if (stack.length === 0) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setStack([])
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [stack.length])
  const isOpen = (id: string) => status[id] === "Відкрита"
  const allIds = stories.filter((s) => isOpen(s.id)).map((s) => s.id)
  const favIds = data.favs.filter(isOpen)
  const tagStories = (tagId: string) =>
    allIds.filter((id) => (data.assign[id] ?? []).includes(tagId))
  const tagCount = (tagId: string) => tagStories(tagId).length

  const back = () => {
    if (nav.v === "play") { setNav(nav.prev); return }
    if (nav.v === "tag") setNav({ v: "tags" })
    else setNav({ v: "menu" })
    setType("all")
    setFilter(NO_FILTER)
  }

  const go = (n: Nav) => {
    setNav(n)
    setType("all")
    setFilter(NO_FILTER)
  }
  const closeTop = () => setStack((s) => s.slice(0, -1))
  const closeAll = () => setStack([])
  const replaceTop = (n: Nav) => setStack((s) => [...s.slice(0, -1), n])
  const play = (id: string, text = false) =>
    setStack((s) => [...s, { v: "play", id, text, prev: nav }])
  /* картка історії відкриває одразу матеріал того ж типу, що й картка */
  const openKind = (id: string, kind: "video" | "audio" | "text") => {
    const m = storyMedia(id).find((x) => x.kind === kind)
    if (m) play(m.id, kind === "text")
    else play(storyCover(id).id, kind === "text")
  }

  const storyOf = (mediaId: string) =>
    materials.find((m) => m.id === mediaId)!.storyId
  const typesOf = (id: string) => {
    const t = new Set<string>(storyMedia(id).map((m) => m.kind))
    if (story(id).hasText) t.add("text")
    return t
  }

  const matches = (id: string) =>
    (type === "all" || storyMedia(id).some((m) => m.kind === type)) &&
    filter.tags.every((t) =>
      t.startsWith("my:") ? (data.assign[id] ?? []).includes(t.slice(3)) : story(id).tags.includes(t),
    ) &&
    (filter.langs.length === 0 || storyMedia(id).some((m) => filter.langs.includes(m.lang)))

  const storyRows = (ids: string[], empty: string) => {
    const shown = ids.filter(matches)
    return (
      <>
        <div className="lib-filters">
          <Segmented
            wide
            aria-label="Тип матеріалів"
            value={type}
            onChange={setType}
            options={[
              { value: "all", label: "Всі" },
              { value: "video", label: "Відео" },
              { value: "audio", label: "Аудіо" },
              { value: "text", label: "Текст" },
            ]}
          />
          <LibFilter value={filter} onChange={setFilter} />
        </div>
        {shown.length === 0 ? (
          <p className="lib-hint">
            {ids.length > 0 && filter.tags.length + filter.langs.length > 0 ? "Немає історій з такими фільтрами." : empty}
          </p>
        ) : (
          <div className="lib-cards">
            {shown.map((id) => (
              <StoryCard key={id} id={id} />
            ))}
          </div>
        )}
      </>
    )
  }

  const StoryCard = ({ id }: { id: string }) => {
    const st = story(id)
    const cover = storyCover(id)
    const types = typesOf(id)
    const dur = storyMedia(id).reduce((a, m) => a + m.duration, 0)
    const read = storyMedia(id).reduce((a, m) => a + (m.readMin ?? 0), 0)
    const sel = p.storySel.includes(id)
    // вигляд картки: за обраним типом, інакше за основним (відео → аудіо → текст)
    const kind: "video" | "audio" | "text" =
      type !== "all" && types.has(type)
        ? type
        : types.has("video")
          ? "video"
          : types.has("audio")
            ? "audio"
            : "text"
    // підпис словами: тип, тривалість або час читання, наявність транскрипції
    const facts =
      kind === "text"
        ? [genreOf(st.tags) || TYPE_LABEL.text, read > 0 && `${read} хв читання`]
        : [
            [...types].filter((t) => t !== "text").map((t) => TYPE_LABEL[t]).join(", "),
            dur > 0 && fmt(dur),
            st.hasText && "є транскрипція",
          ]
    const openCard = () => openKind(id, kind)
    return (
      <article
        className={`lib-story is-mat is-story is-${kind} ${sel ? "selected" : ""}`}
      >
        <span className="lib-kind-ico lib-kind-ico-lg">
          <Icon n={TYPE_ICON[kind]} s="md" />
        </span>
        <div className="lib-story-body">
          <button className="lib-story-title" onClick={openCard}>
            {st.title}
          </button>
          <p>{st.summary}</p>
          <span className="found-meta">{facts.filter(Boolean).join(" · ")}</span>
        </div>
      </article>
    )
  }

  const MatCard = ({
    m,
    asText = false,
    current = false,
    onOpen,
  }: {
    m: Material
    asText?: boolean
    current?: boolean
    onOpen: () => void
  }) => {
    const kind: "video" | "audio" | "text" = asText ? "text" : m.kind
    const heading = asText ? "Інтерв'ю або сторонній матеріал" : m.title
    const desc = asText
      ? "Текст розмови або матеріал від третьої сторони"
      : `${m.speaker} · ${m.recorded}`
    return (
      <article className={`lib-story is-${kind} is-mat ${current ? "selected" : ""}`}>
        <span className="lib-kind-ico lib-kind-ico-lg">
          <Icon n={TYPE_ICON[kind]} s="md" />
        </span>
        <div className="lib-story-body">
          <button className="lib-story-title" onClick={onOpen}>
            {heading}
          </button>
          <p>{desc}</p>
          {(kind !== "text" || (!asText && m.readMin)) && (
            <span className="found-meta">
              {kind !== "text" && (
                <Tip text={TYPE_LABEL[kind]}>
                  <Icon n={TYPE_ICON[kind]} s="sm" />
                </Tip>
              )}
              {kind !== "text" && m.duration > 0 && (
                <Tip text="Тривалість">
                  <span>{fmt(m.duration)}</span>
                </Tip>
              )}
              {kind === "text" && !asText && m.readMin ? (
                <Tip text="Час читання">
                  <span>{m.readMin} хв читання</span>
                </Tip>
              ) : null}
            </span>
          )}
        </div>
      </article>
    )
  }

  const NavItem = ({
    icon,
    label,
    count,
    to,
  }: {
    icon: IconName
    label: string
    count?: number
    to: Nav
  }) => (
    <button onClick={() => go(to)}>
      <Icon n={icon} s="lg" />
      <span className="lbl">{label}</span>
      {count !== undefined && count > 0 && <small>{count}</small>}
    </button>
  )

  const renderPlay = (d: Extract<Nav, { v: "play" }>): React.ReactNode => {
    const cur = d
    const st = story(storyOf(cur.id))
    return (
      <div className="lib-detail">
        <Media
          key={`${cur.id}:${cur.text}:${cur.t ?? 0}`}
          id={cur.id}
          t0={cur.t}
          e0={cur.e}
          inline
          textOnly={cur.text}
          onClose={closeTop}
        />
        {(() => {
          const all = storyMedia(st.id)
          const others = all.filter(
            (m) => m.id !== cur.id || (cur.text && m.kind !== "text"),
          )
          const showTr = st.hasText && !cur.text && !all.every((m) => m.kind === "text")
          if (others.length === 0 && !showTr) return null
          return (
            <>
              <hr className="lib-sep" />
              <h4 className="lib-subhead">Матеріали</h4>
              <div className="lib-cards">
                {others.map((m) => (
                  <MatCard
                    key={m.id}
                    m={m}
                    onOpen={() => replaceTop({ ...cur, id: m.id, text: false })}
                  />
                ))}
                {showTr && (
                  <MatCard m={all[0]} asText onOpen={() => replaceTop({ ...cur, text: true })} />
                )}
              </div>
            </>
          )
        })()}
      </div>
    )
  }

  let title = "Бібліотека"
  let body: React.ReactNode = null
  let crumbAction: React.ReactNode = null
  if (nav.v === "all") {
    title = "Всі історії"
    body = storyRows(allIds, "Історій немає.")
  } else if (nav.v === "favs") {
    title = "Вибрані історії"
    body = storyRows(favIds, "Позначайте історії зірочкою — вони з’являться тут.")
  } else if (nav.v === "tags") {
    title = "Мої теги"
    body = (
      <>
        {data.tags.length === 0 ? (
          <p className="lib-hint">Тегів ще немає.</p>
        ) : (
          <nav className="side-nav lib-menu">
            {data.tags.map((t) => (
              <button key={t.id} onClick={() => go({ v: "tag", id: t.id })}>
                <Icon n="tag" s="lg" />
                <span className="lbl">{t.name}</span>
                <small>{tagCount(t.id)}</small>
              </button>
            ))}
          </nav>
        )}
        <LinkButton onClick={p.onManageTags}>Керувати тегами</LinkButton>
      </>
    )
  } else if (nav.v === "quotes") {
    title = "Вибрані цитати"
    const qs = data.quotes
    const when = (q: (typeof qs)[number]) => (mat(q.mid).kind === "text" ? "" : q.b > q.a ? `${fmt(q.a)}–${fmt(q.b)}` : fmt(q.a))
    if (qs.length > 0)
      crumbAction = (
        <span className="tipw q-export" data-tip="Експорт у Word">
          <Button size="sm" onClick={() => download("збірка-цитат.doc", "application/msword", quotesDoc(qs, data.tags, data.assign))}>
            <Icon n="download" s="sm" />
            Експорт
          </Button>
        </span>
      )
    body =
      qs.length === 0 ? (
        <p className="lib-hint">У збірці ще немає цитат. Додавайте їх кнопкою «+» біля цитати в результатах пошуку або в транскрипті.</p>
      ) : (
        <>
          <ul className="q-list">
            {qs.map((q) => {
              const m = mat(q.mid)
              return (
                <li key={q.id} className="q-card">
                  <p
                    className="q-text"
                    onClick={() =>
                      setStack((s) => [...s, { v: "play", id: q.mid, text: m.kind === "text", t: q.a, e: q.b, prev: nav }])
                    }
                  >
                    «{q.text}»
                  </p>
                  <div className="q-src">
                    <div className="q-meta">
                      <span className="q-who">{m.speaker}</span>
                      {[m.recorded, when(q)].filter(Boolean).map((x) => ` · ${x}`)}
                    </div>
                    <div className="q-foot">
                      <span className="q-story">
                        <Icon n={TYPE_ICON[m.kind]} s="sm" />
                        <LinkButton onClick={() => openKind(m.storyId, m.kind)}>{m.story}</LinkButton>
                      </span>
                      {delId === q.id ? (
                        <Button
                          size="sm"
                          variant="danger"
                          className="q-del"
                          autoFocus
                          onBlur={() => setDelId("")}
                          onClick={() => {
                            act.removeQuote(q.id)
                            setDelId("")
                          }}
                        >
                          Прибрати?
                        </Button>
                      ) : (
                        <IconButton size="sm" className="q-del" aria-label="Прибрати зі збірки" onClick={() => setDelId(q.id)}>
                          <Icon n="trash" s="sm" />
                        </IconButton>
                      )}
                    </div>

                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )
  } else if (nav.v === "tag") {
    const t = data.tags.find((x) => x.id === nav.id)
    title = t?.name ?? "Тег"
    body = storyRows(tagStories(nav.id), "З цим тегом ще немає історій.")
  }

  const panelName = p.scripts ? "Сценарії" : "Бібліотека"
  const showLabel = "Показати бібліотеку"

  if (!p.open) {
    const railGo = (to: Nav) => {
      go(to)
      p.onToggle()
    }
    const items: { icon: IconName; label: string; run: () => void }[] = p.scripts
      ? [{ icon: "file", label: "Згенеровані сценарії", run: p.onToggle }]
      : [
          { icon: "grid", label: "Всі історії", run: () => railGo({ v: "all" }) },
          { icon: "star", label: "Вибрані історії", run: () => railGo({ v: "favs" }) },
          { icon: "chat", label: "Вибрані цитати", run: () => railGo({ v: "quotes" }) },
          { icon: "tag", label: "Мої теги", run: () => railGo({ v: "tags" }) },
        ]
    return (
      <aside className="lib-rail" aria-label={panelName}>
        {/* у сценаріях іконка файлу сама розгортає панель — окрема кнопка дублювала б її */}
        {!p.scripts && (
          <>
            <Tip text={showLabel}>
              <IconButton aria-label={showLabel} onClick={p.onToggle}>
                <Icon n="panelR" s="md" />
              </IconButton>
            </Tip>
            <hr className="lib-rail-sep" />
          </>
        )}
        {items.map((it, i) => (
          <span key={it.label} className="lib-rail-item">
            {it.icon === "star" && <hr className="lib-rail-sep" />}
            <Tip text={it.label}>
              <IconButton aria-label={it.label} onClick={it.run}>
                <Icon n={it.icon} s="md" />
              </IconButton>
            </Tip>
          </span>
        ))}
      </aside>
    )
  }
  const collapseBtn = (
    <IconButton
      className="lib-collapse"
      aria-label={p.scripts ? "Сховати сценарії" : "Сховати бібліотеку"}
      onClick={p.onToggle}
    >
      <Icon n="panelR" s="md" />
    </IconButton>
  )
  return (
    <aside className="lib" aria-label={panelName}>
      <div className="lib-main">
        <div className="lib-scroll">
            {p.scripts ? (
              <>
                <div className="lib-head">
                  <h2 className="side-head lib-title">Сценарії</h2>
                  {collapseBtn}
                </div>
                {data.scripts.length === 0 ? (
                  <p className="lib-hint">Згенерованих сценаріїв ще немає.</p>
                ) : (
                  <ul className="sc-list">
                    {data.scripts.map((sc) => (
                      <li key={sc.id}>
                        <button
                          className="sc-row"
                          aria-current={p.scripts?.openId === sc.id || undefined}
                          onClick={() => p.scripts?.onOpen(sc.id)}
                        >
                          <span className="sc-row-title">{sc.title}</span>
                          <span className="sc-row-date">{dt(sc.created)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            ) : nav.v === "menu" ? (
              <>
                <div className="lib-head">
                  <h2 className="side-head lib-title">Бібліотека</h2>
                  {collapseBtn}
                </div>
                <nav className="side-nav lib-menu lib-menu-main">
                    <NavItem icon="grid" label="Всі історії" count={allIds.length} to={{ v: "all" }} />
                    <hr className="lib-sep" />
                      <NavItem icon="star" label="Вибрані історії" count={favIds.length} to={{ v: "favs" }} />
                    <NavItem icon="chat" label="Вибрані цитати" count={data.quotes.length} to={{ v: "quotes" }} />
                    <NavItem icon="tag" label="Мої теги" to={{ v: "tags" }} />
                </nav>
              </>
            ) : (
              <>
                <div className="lib-crumb">
                  <IconButton aria-label="Назад" onClick={back}>
                    <Icon n="back" s="md" />
                  </IconButton>
                  <span>{title}</span>
                  {nav.v === "quotes" && data.quotes.length > 0 && <span className="q-count">{data.quotes.length}</span>}
                  {crumbAction}
                  {collapseBtn}
                </div>
                <div className="lib-body">{body}</div>
              </>
            )}
          </div>
      </div>
      {stack.length > 0 && (() => {
        const i = stack.length - 1
        const d = stack[i]
        const sid = d.v === "play" ? storyOf(d.id) : ""
        const fav = data.favs.includes(sid)
        return (
          <div className="drawer-layer">
            <button className="drawer-backdrop" aria-label="Закрити" onClick={closeAll} />
            <section className="drawer" role="dialog" aria-label="Матеріал">
              {/* підказка, що клік поза панеллю її закриває */}
              <button type="button" className="drawer-out-close" aria-label="Закрити панель" onClick={closeAll}>
                <Icon n="close" s="md" />
              </button>
              <header className="drawer-head">
                {i > 0 && (
                  <IconButton aria-label="Назад" onClick={closeTop}>
                    <Icon n="back" s="md" />
                  </IconButton>
                )}
                <div className="drawer-title">
                  <h3>{d.v === "play" ? story(sid).title : "Історія"}</h3>
                </div>
                {d.v === "play" && (
                  <div className="drawer-actions">
                    {p.canScript && (
                      <Button
                        variant="primary"
                        size="sm"
                        aria-label="До сценарію"
                        onClick={() => {
                          setStack([])
                          p.onToScript(sid)
                        }}
                      >
                        <Icon n="spark" s="sm" />
                        <span>До сценарію</span>
                      </Button>
                    )}
                    <Button
                      className="mfav"
                      size="sm"
                      aria-pressed={fav}
                      aria-label={fav ? "Видалити з вибраного" : "Додати до вибраного"}
                      onClick={() => {
                        act.toggleFav(sid)
                        toast(fav ? "Історію видалено з вибраного" : "Історію додано до вибраного")
                      }}
                    >
                      <Icon n="star" s="sm" fill={fav} />
                      <span>{fav ? "У вибраному" : "У вибране"}</span>
                    </Button>
                  </div>
                )}
                <IconButton aria-label="Закрити" onClick={closeAll}>
                  <Icon n="close" s="md" />
                </IconButton>
              </header>
              <div key={`${i}:${d.v === "play" ? `${d.id}:${d.text}` : ""}`} className="drawer-body">
                {d.v === "play" ? renderPlay(d) : null}
              </div>
            </section>
          </div>
        )
      })()}
    </aside>
  )
}
