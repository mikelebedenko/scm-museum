import { useEffect, useState, type MouseEvent } from "react"
import { Button } from "../components/Button"
import { Segmented } from "../components/Segmented"
import { FilterButton } from "../components/FilterButton"
import { IconButton } from "../components/IconButton"
import { LinkButton } from "../components/LinkButton"
import { Icon, Tip, toast, type IconName } from "../ui"
import Media from "./Media"
import { Chip } from "../components/Chip"
import { useActions, useMe, useStore } from "../store"
import {
  materials,
  stories,
  story,
  storyMedia,
  storyCover,
  frag,
  genreOf,
  mat,
  fragStart,
  fragEnd,
  type Material,
} from "../data"
import { fmt, dt } from "../lib"

/** Крестик зовні панелі їде за курсором по висоті, поки той над затемненням. */
function followClose(e: MouseEvent<HTMLDivElement>) {
  const el = e.target as HTMLElement
  if (!el.closest(".drawer-backdrop, .drawer-out-close")) return restClose(e)
  if (!matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return
  const btn = e.currentTarget.querySelector<HTMLElement>(".drawer-out-close")
  const box = btn?.parentElement?.getBoundingClientRect()
  if (!btn || !box) return
  const edge = btn.offsetHeight
  btn.style.top = `${Math.min(Math.max(e.clientY - box.top, edge), box.height - edge)}px`
}

function restClose(e: MouseEvent<HTMLDivElement>) {
  e.currentTarget.querySelector<HTMLElement>(".drawer-out-close")?.style.removeProperty("top")
}

type Nav =
  | { v: "menu" }
  | { v: "all" }
  | { v: "favs" }
  | { v: "tags" }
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
  selSummary: string
  canScript: boolean
  open: boolean
  onToggle: () => void
  fragSel: string[]
  playReq: { id: string; t: number; e: number; n: number } | null
  onToggleStory: (id: string) => void
  onToggleFrag: (id: string) => void
  onSetStories: (ids: string[], on: boolean) => void
  onClear: () => void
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
  /* відкритий матеріал у drawer: відео, аудіо або текст */
  const [stack, setStack] = useState<Nav[]>([])
  const [type, setType] = useState<TypeFilter>("all")
  const [sheet, setSheet] = useState(false)

  useEffect(() => {
    if (p.playReq)
      setStack([{ v: "play", id: p.playReq.id, text: false, t: p.playReq.t, e: p.playReq.e, prev: { v: "menu" } }])
  }, [p.playReq])
  useEffect(() => {
    if (stack.length === 0) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setStack([])
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [stack.length])
  useEffect(() => {
    if (!p.selSummary) setSheet(false)
  }, [p.selSummary])
  useEffect(() => {
    if (!sheet) return
    const f = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false)
    addEventListener("keydown", f)
    return () => removeEventListener("keydown", f)
  }, [sheet])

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
  }

  const go = (n: Nav) => {
    setNav(n)
    setType("all")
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

  const StoryRows = ({
    ids,
    empty,
  }: {
    ids: string[]
    empty: string
  }) => {
    const shown = ids.filter(
      (id) =>
        type === "all" || storyMedia(id).some((m) => m.kind === type),
    )
    return (
      <>
        <div className="lib-filters">
          <Segmented
            className="lib-seg"
            aria-label="Тип матеріалів"
            value={type}
            onChange={setType}
            options={[
              { value: "all", label: "Усі" },
              { value: "video", label: "Відео" },
              { value: "audio", label: "Аудіо" },
              { value: "text", label: "Текст" },
            ]}
          />
          <IconButton className="lib-filter-btn" aria-label="Фільтри">
            <Icon n="filter" s={20} />
          </IconButton>
        </div>
        {shown.length === 0 ? (
          <p className="lib-hint">{empty}</p>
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

  const StoryCard = ({ id, picked = false }: { id: string; picked?: boolean }) => {
    const st = story(id)
    const cover = storyCover(id)
    const types = typesOf(id)
    const dur = storyMedia(id).reduce((a, m) => a + m.duration, 0)
    const read = storyMedia(id).reduce((a, m) => a + (m.readMin ?? 0), 0)
    const sel = p.storySel.includes(id)
    // вигляд картки: за обраним типом, інакше за основним (відео → аудіо → текст)
    const kind: "video" | "audio" | "text" =
      !picked && type !== "all" && types.has(type)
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
    const removeBtn = (
      <IconButton
        className="lib-card-remove"
        size="sm"
        aria-label="Прибрати зі сценарію"
        onClick={() => p.onToggleStory(id)}
      >
        <Icon n="close" s={16} />
      </IconButton>
    )
    const openCard = () => {
      if (picked) setSheet(false)
      openKind(id, kind)
    }
    return (
      <article
        className={`lib-story is-mat is-story is-${kind} ${sel && !picked ? "selected" : ""} ${picked ? "is-picked" : ""}`}
      >
        <span className="lib-kind-ico lib-kind-ico-lg">
          <Icon n={TYPE_ICON[kind]} s={20} />
        </span>
        <div className="lib-story-body">
          <button className="lib-story-title" onClick={openCard}>
            {st.title}
          </button>
          <p>{st.summary}</p>
          <span className="found-meta">{facts.filter(Boolean).join(" · ")}</span>
        </div>
        {picked && removeBtn}
      </article>
    )
  }

  const FragCard = ({ fid }: { fid: string }) => {
    const f = frag(fid)
    const m = mat(f.mid)
    const kind = m.kind
    const range = `${fmt(fragStart(f))} – ${fmt(fragEnd(f))}`
    const open = () => {
      setSheet(false)
      setStack((s) => [...s, { v: "play", id: m.id, text: false, t: fragStart(f), e: fragEnd(f), prev: nav }])
    }
    return (
      <article className={`lib-story is-${kind} is-picked`}>
        <div className="lib-story-body">
          <button className="lib-story-title" onClick={open}>
            {m.story}
          </button>
          <p>{f.desc}</p>
          <span className="found-meta">
            <Tip text={TYPE_LABEL[kind]}>
              <Icon n={TYPE_ICON[kind]} s={14} />
            </Tip>
            <Tip text="Позначений фрагмент">
              <span>{range}</span>
            </Tip>
          </span>
        </div>
        <IconButton
          className="lib-card-remove"
          size="sm"
          aria-label="Прибрати фрагмент"
          onClick={() => p.onToggleFrag(fid)}
        >
          <Icon n="close" s={16} />
        </IconButton>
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
          <Icon n={TYPE_ICON[kind]} s={22} />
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
                  <Icon n={TYPE_ICON[kind]} s={14} />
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
      <Icon n={icon} s={24} />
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
  if (nav.v === "all") {
    title = "Усі історії"
    body = <StoryRows ids={allIds} empty="Історій немає." />
  } else if (nav.v === "favs") {
    title = "Вибрані історії"
    body = <StoryRows ids={favIds} empty="Позначайте історії зірочкою — вони з’являться тут." />
  } else if (nav.v === "tags") {
    title = "Список тегів"
    body = (
      <>
        {data.tags.length === 0 ? (
          <p className="lib-hint">Тегів ще немає.</p>
        ) : (
          <nav className="side-nav lib-menu">
            {data.tags.map((t) => (
              <button key={t.id} onClick={() => go({ v: "tag", id: t.id })}>
                <Icon n="tag" s={24} />
                <span className="lbl">{t.name}</span>
                <small>{tagCount(t.id)}</small>
              </button>
            ))}
          </nav>
        )}
        <LinkButton onClick={p.onManageTags}>Керувати тегами</LinkButton>
      </>
    )
  } else if (nav.v === "tag") {
    const t = data.tags.find((x) => x.id === nav.id)
    title = t?.name ?? "Тег"
    body = <StoryRows ids={tagStories(nav.id)} empty="З цим тегом ще немає історій." />
  }

  const panelName = p.scripts ? "Сценарії" : "Бібліотека"
  const showLabel = p.scripts ? "Показати сценарії" : "Показати бібліотеку"

  if (!p.open) {
    const railGo = (to: Nav) => {
      go(to)
      p.onToggle()
    }
    const items: { icon: IconName; label: string; run: () => void }[] = p.scripts
      ? [{ icon: "file", label: "Згенеровані сценарії", run: p.onToggle }]
      : [
          { icon: "grid", label: "Усі історії", run: () => railGo({ v: "all" }) },
          { icon: "star", label: "Вибрані історії", run: () => railGo({ v: "favs" }) },
          { icon: "tag", label: "Список тегів", run: () => railGo({ v: "tags" }) },
        ]
    return (
      <aside className="lib-rail" aria-label={panelName}>
        <Tip text={showLabel}>
          <IconButton aria-label={showLabel} onClick={p.onToggle}>
            <Icon n="panelR" s={20} />
          </IconButton>
        </Tip>
        <hr className="lib-rail-sep" />
        {items.map((it, i) => (
          <span key={it.label} className="lib-rail-item">
            {it.icon === "star" && <hr className="lib-rail-sep" />}
            <Tip text={it.label}>
              <IconButton aria-label={it.label} onClick={it.run}>
                <Icon n={it.icon} s={22} />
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
      <Icon n="panelR" s={20} />
    </IconButton>
  )
  const fragRows = p.fragSel
  const sheetDur =
    p.storySel.reduce(
      (a, id) =>
        a + storyMedia(id).reduce((x, m) => x + (m.kind === "text" ? 0 : m.duration), 0),
      0,
    ) +
    fragRows.reduce((a, fid) => {
      const f = frag(fid)
      return mat(f.mid).kind === "text" ? a : a + fragEnd(f) - fragStart(f)
    }, 0)
  const sheetRead = p.storySel.reduce(
    (a, id) => a + storyMedia(id).reduce((x, m) => x + (m.readMin ?? 0), 0),
    0,
  )
  const sheetSummary = [
    p.storySel.length ? `${p.storySel.length} іст.` : "",
    fragRows.length ? `${fragRows.length} фрагм.` : "",
    sheetDur > 0 ? `${fmt(sheetDur)} запису` : "",
    sheetRead > 0 ? `${sheetRead} хв читання` : "",
  ]
    .filter(Boolean)
    .join(" · ")
  /* на сторінці «Сценарії» вибрані джерела вже видно в полі запиту */
  const showBar = !p.scripts && !!p.selSummary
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
                    <NavItem icon="grid" label="Усі історії" count={allIds.length} to={{ v: "all" }} />
                    <hr className="lib-sep" />
                      <NavItem icon="star" label="Вибрані історії" count={favIds.length} to={{ v: "favs" }} />
                    <NavItem icon="tag" label="Список тегів" to={{ v: "tags" }} />
                </nav>
              </>
            ) : (
              <>
                <div className="lib-crumb">
                  <IconButton aria-label="Назад" onClick={back}>
                    <Icon n="back" s={20} />
                  </IconButton>
                  <span>{title}</span>
                  {collapseBtn}
                </div>
                <div className="lib-body">{body}</div>
              </>
            )}
          </div>
        {sheet && showBar && (
          <>
            <button className="lib-backdrop" aria-label="Закрити список" onClick={() => setSheet(false)} />
        <div className="lib-sheet" role="dialog" aria-label="Джерела для сценарію">
          <span className="lib-sheet-handle" aria-hidden />
          <div className="lib-sheet-head">
            <div>
              <h3 className="lib-sheet-title">Джерела для сценарію</h3>
              <p className="lib-sheet-sum">{sheetSummary}</p>
            </div>
            <IconButton size="sm" aria-label="Закрити" onClick={() => setSheet(false)}>
              <Icon n="close" s={16} />
            </IconButton>
          </div>
          {p.storySel.length > 0 && (
            <>
              {fragRows.length > 0 && <h4 className="lib-subhead">Історії</h4>}
              <div className="lib-cards">
                {p.storySel.map((id) => (
                  <StoryCard key={id} id={id} picked />
                ))}
              </div>
            </>
          )}
          {fragRows.length > 0 && (
            <>
              {p.storySel.length > 0 && <hr className="lib-sep" />}
              <h4 className="lib-subhead">Фрагменти</h4>
              <div className="lib-cards">
                {fragRows.map((fid) => (
                  <FragCard key={fid} fid={fid} />
                ))}
              </div>
            </>
          )}
        </div>
          </>
        )}
      </div>
      {showBar && (
        <div className="lib-bar">
          <div className="sel-row">
            <button
              className="sel-toggle"
              aria-expanded={sheet}
              onClick={() => setSheet(!sheet)}
            >
              <span>Вибрано: {p.selSummary}</span>
              <span className={`acc-chev ${sheet ? "" : "is-open"}`}>
                <Icon n="down" s={16} />
              </span>
            </button>
            <LinkButton onClick={p.onClear}>Очистити все</LinkButton>
          </div>
        </div>
      )}
      {stack.length > 0 && (() => {
        const i = stack.length - 1
        const d = stack[i]
        const sid = d.v === "play" ? storyOf(d.id) : ""
        const fav = data.favs.includes(sid)
        return (
          <div className="drawer-layer" onMouseMove={followClose} onMouseLeave={restClose}>
            <button className="drawer-backdrop" aria-label="Закрити" onClick={closeAll} />
            <section className="drawer" role="dialog" aria-label="Матеріал">
              {/* підказка, що клік поза панеллю її закриває */}
              <button type="button" className="drawer-out-close" aria-label="Закрити панель" onClick={closeAll}>
                <Icon n="close" s={20} />
              </button>
              <header className="drawer-head">
                {i > 0 && (
                  <IconButton aria-label="Назад" onClick={closeTop}>
                    <Icon n="back" s={20} />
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
                        <Icon n="spark" s={14} />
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
                      <Icon n="star" s={14} fill={fav} />
                      <span>{fav ? "У вибраному" : "У вибране"}</span>
                    </Button>
                  </div>
                )}
                <IconButton aria-label="Закрити" onClick={closeAll}>
                  <Icon n="close" s={20} />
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
