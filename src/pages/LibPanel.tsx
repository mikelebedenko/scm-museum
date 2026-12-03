import { useEffect, useState } from "react"
import { Button } from "../components/Button"
import { Segmented } from "../components/Segmented"
import { FilterButton } from "../components/FilterButton"
import { IconButton } from "../components/IconButton"
import { LinkButton } from "../components/LinkButton"
import { Icon, Tip, type IconName } from "../ui"
import Media from "./Media"
import { Chip } from "../components/Chip"
import { useActions, useMe, useStore } from "../store"
import {
  materials,
  stories,
  story,
  storyMedia,
  storyCover,
  thumbUrl,
  frag,
  genreOf,
  mat,
  fragStart,
  fragEnd,
  type Material,
} from "../data"
import { fmt, dt } from "../lib"

type Nav =
  | { v: "menu" }
  | { v: "all" }
  | { v: "favs" }
  | { v: "tags" }
  | { v: "tag"; id: string }
  | { v: "story"; id: string; prev: Nav }
  | { v: "systag"; name: string; prev: Nav }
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
  /** Перехід до генерації; на сторінці «Сценарії» не передається — там своя кнопка. */
  onGenerate?: () => void
  /** Відкрити сторінку «Сценарії» з цією історією як джерелом. */
  onToScript: (id: string) => void
  onManageTags: () => void
  /** Лише на сторінці «Сценарії»: список згенерованих сценаріїв поруч із бібліотекою. */
  scripts?: { openId: string | null; onOpen: (id: string) => void }
}

export function LibPanel(p: Props) {
  const { data } = useMe()
  const { state } = useStore()
  const act = useActions()
  const status = state.settings.storyStatus
  const [nav, setNav] = useState<Nav>({ v: "menu" })
  /* стек drawer-ів: історія → матеріал (відео/текст) поверх */
  const [stack, setStack] = useState<Nav[]>([])
  const [type, setType] = useState<TypeFilter>("all")
  const [tab, setTab] = useState<"scripts" | "lib">("scripts")
  const [sheet, setSheet] = useState(false)

  useEffect(() => {
    if (p.playReq)
      setStack([
        { v: "story", id: materials.find((m) => m.id === p.playReq!.id)!.storyId, prev: { v: "menu" } },
        { v: "play", id: p.playReq.id, text: false, t: p.playReq.t, e: p.playReq.e, prev: { v: "menu" } },
      ])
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
    if (nav.v === "story" || nav.v === "play" || nav.v === "systag") { setNav(nav.prev); return }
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
  const openStory = (id: string) => setStack((s) => [...s, { v: "story", id, prev: nav }])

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
    const goStory = () => {
      if (picked) setSheet(false)
      openStory(id)
    }
    return (
      <article
        className={`lib-story is-${kind} ${sel && !picked ? "selected" : ""} ${picked ? "is-picked" : ""}`}
      >
        {kind === "text" ? null : (
          <div className="lib-thumb">
            <button onClick={goStory} aria-label={`Відкрити історію ${st.title}`}>
              {kind === "video" ? (
                <img
                  src={thumbUrl(cover.id, 320, 200)}
                  alt=""
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.style.visibility = "hidden"
                  }}
                />
              ) : (
                <span className="lib-thumb-audio">
                  <Icon n="audio" s={36} />
                </span>
              )}
            </button>
          </div>
        )}
        <div className="lib-story-body">
          <button className="lib-story-title" onClick={goStory}>
            {st.title}
          </button>
          <p>{st.summary}</p>
          <span className="found-meta">
            {kind === "text" && genreOf(st.tags) && (
              <span className="lib-genre">{genreOf(st.tags)}</span>
            )}
            {[...types].map((t) => (
              <Tip key={t} text={TYPE_LABEL[t]}>
                <Icon n={TYPE_ICON[t]} s={14} />
              </Tip>
            ))}
            {dur > 0 && (
              <Tip text="Загальна тривалість">
                <span>{fmt(dur)}</span>
              </Tip>
            )}
            {dur === 0 && read > 0 && (
              <Tip text="Час читання">
                <span>{read} хв</span>
              </Tip>
            )}
          </span>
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
        {kind !== "text" && (
          <div className="lib-thumb">
            <button onClick={open} aria-label={`Відкрити фрагмент ${range}`}>
              {kind === "video" ? (
                <img
                  src={thumbUrl(m.id, 320, 200)}
                  alt=""
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.style.visibility = "hidden"
                  }}
                />
              ) : (
                <span className="lib-thumb-audio">
                  <Icon n="audio" s={36} />
                </span>
              )}
            </button>
          </div>
        )}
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
      <article className={`lib-story is-${kind} ${kind === "text" ? "is-mat-text" : ""} ${current ? "selected" : ""}`}>
        {kind !== "text" ? (
          <div className="lib-thumb">
            <button onClick={onOpen} aria-label={`Відкрити ${heading}`}>
              {kind === "video" ? (
                <img
                  src={thumbUrl(m.id, 320, 200)}
                  alt=""
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.style.visibility = "hidden"
                  }}
                />
              ) : (
                <span className="lib-thumb-audio">
                  <Icon n="audio" s={36} />
                </span>
              )}
            </button>
          </div>
        ) : (
          <span className="lib-kind-ico lib-kind-ico-lg">
            <Icon n="file" s={22} />
          </span>
        )}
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

  const renderStory = (d: Extract<Nav, { v: "story" }>): React.ReactNode => {
    const st = story(d.id)
    const cover = storyCover(d.id)
    const media = storyMedia(d.id)
    const fav = data.favs.includes(d.id)
    const genre = genreOf(st.tags)
    return (
      <div className="lib-detail">
        {cover.kind === "video" && (
          <button className="lib-hero" onClick={() => play(cover.id)} aria-label="Відтворити">
            <img src={thumbUrl(cover.id, 640, 360)} alt="" onError={(e) => { e.currentTarget.style.visibility = "hidden" }} />
            <span className="lib-hero-play"><Icon n="play" s={20} fill /></span>
          </button>
        )}
        {cover.kind === "audio" && (
          <button className="lib-hero is-audio" onClick={() => play(cover.id)} aria-label="Слухати">
            <span className="lib-thumb-audio" />
            <span className="lib-page is-audio" aria-hidden>
              <span className="lib-wave-mini">
                {Array.from({ length: 40 }).map((_, i) => {
                  const rnd = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1
                  const mod = 0.8 + 0.2 * Math.sin(i / 5)
                  return (
                    <i
                      key={i}
                      className={i < 8 ? "on" : undefined}
                      style={{ height: `${Math.round(20 + 70 * rnd * mod)}%` }}
                    />
                  )
                })}
              </span>
              <i className="trk" />
            </span>
            <span className="lib-read-btn">
              <Icon n="play" s={14} fill />
              Слухати
            </span>
          </button>
        )}
        {cover.kind === "text" && (
          <button className="lib-hero is-text" onClick={() => play(cover.id, true)} aria-label="Читати">
            <span className="lib-thumb-audio" />
            <span className="lib-page" aria-hidden>
              <i className="t" />
              <i /><i /><i /><i /><i /><i />
            </span>
            <span className="lib-read-btn">
              <Icon n="file" s={16} />
              Читати
            </span>
          </button>
        )}
        <div className="lib-detail-head">
          <p className="lib-meta">
            {cover.kind === "text" && genre ? (
              <span className="lib-genre">{genre}</span>
            ) : (
              <span className={`kind ${cover.kind}`}>
                <Icon n={TYPE_ICON[cover.kind]} s={12} />
                {TYPE_LABEL[cover.kind]}
              </span>
            )}
            {cover.speaker} · {cover.recorded}
            {cover.duration > 0 && ` · ${fmt(cover.duration)}`}
            {cover.kind === "text" && cover.readMin ? ` · ${cover.readMin} хв читання` : ""}
          </p>
        </div>
        <p className="lib-hint">{st.summary}</p>
        <div className="chips">
          {st.tags
            .filter((t) => !genre || t.toLowerCase() !== genre.toLowerCase())
            .map((t) => (
              <button
                key={t}
                className="chip lib-tag"
                onClick={() => {
                  setStack([])
                  setNav({ v: "systag", name: t, prev: nav })
                }}
              >
                {t}
              </button>
            ))}
        </div>
        {p.canScript && (
          <Button
            variant="primary"
            className="lib-to-script"
            onClick={() => {
              setStack([])
              p.onToScript(d.id)
            }}
          >
            <Icon n="spark" s={14} />
            До сценарію
          </Button>
        )}
        {cover.kind === "text" && cover.segments[0] && (
          <div className="lib-quote-wrap">
            <p className="lib-quote">«{cover.segments[0].uk}»</p>
            <LinkButton onClick={() => play(cover.id, true)}>Читати далі</LinkButton>
          </div>
        )}
        {(() => {
          const extra = media.slice(1)
          const showTr = st.hasText && cover.kind !== "text"
          if (extra.length === 0 && !showTr) return null
          return (
            <>
              <hr className="lib-sep" />
              <h4 className="lib-subhead">Додаткові матеріали</h4>
              <div className="lib-cards">
                {extra.map((m) => (
                  <MatCard key={m.id} m={m} onOpen={() => play(m.id)} />
                ))}
                {showTr && (
                  <MatCard m={media[0]} asText onOpen={() => play(media[0].id, true)} />
                )}
              </div>
            </>
          )
        })()}
      </div>
    )
  }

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
          selected={p.storySel.includes(st.id)}
          onToggleSelected={() => p.onToggleStory(st.id)}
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
              <h4 className="lib-subhead">Додаткові матеріали</h4>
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
  } else if (nav.v === "systag") {
    title = nav.name
    body = (
      <StoryRows
        ids={allIds.filter((id) => story(id).tags.includes(nav.name))}
        empty="З цим тегом немає історій."
      />
    )
  } else if (nav.v === "tag") {
    const t = data.tags.find((x) => x.id === nav.id)
    title = t?.name ?? "Тег"
    body = <StoryRows ids={tagStories(nav.id)} empty="З цим тегом ще немає історій." />
  }

  if (!p.open) {
    const railGo = (to: Nav) => {
      setTab("lib")
      go(to)
      p.onToggle()
    }
    const items: { icon: IconName; label: string; run: () => void }[] = [
      { icon: "grid", label: "Усі історії", run: () => railGo({ v: "all" }) },
      { icon: "star", label: "Вибрані історії", run: () => railGo({ v: "favs" }) },
      { icon: "tag", label: "Список тегів", run: () => railGo({ v: "tags" }) },
    ]
    if (p.scripts)
      items.unshift({
        icon: "file",
        label: "Згенеровані сценарії",
        run: () => {
          setTab("scripts")
          p.onToggle()
        },
      })
    return (
      <aside className="lib-rail" aria-label="Бібліотека">
        <Tip text="Показати бібліотеку">
          <IconButton aria-label="Показати бібліотеку" onClick={p.onToggle}>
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
      aria-label="Сховати бібліотеку"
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
  const showBar = !!p.selSummary
  return (
    <aside className="lib" aria-label="Бібліотека">
      <div className="lib-main">
        <div className="lib-scroll">
            {p.scripts && (
              <div className="lib-head">
                <Segmented
                  className="lib-seg"
                  aria-label="Права панель"
                  value={tab}
                  onChange={setTab}
                  options={[
                    { value: "scripts", label: "Сценарії" },
                    { value: "lib", label: "Бібліотека" },
                  ]}
                />
                {collapseBtn}
              </div>
            )}
            {p.scripts && tab === "scripts" ? (
              data.scripts.length === 0 ? (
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
              )
            ) : nav.v === "menu" ? (
              <>
                {!p.scripts && (
                  <div className="lib-head">
                    <h2 className="side-head lib-title">Бібліотека</h2>
                    {collapseBtn}
                  </div>
                )}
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
                  {!p.scripts && collapseBtn}
                </div>
                <div className="lib-body">{body}</div>
              </>
            )}
          </div>
        {sheet && (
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
          {p.onGenerate && (
            <Button variant="primary" disabled={!p.canScript} onClick={p.onGenerate}>
              <Icon n="spark" s={14} />
              Згенерувати сценарій
            </Button>
          )}
        </div>
      )}
      {stack.length > 0 && (() => {
        const i = stack.length - 1
        const d = stack[i]
        return (
          <div className="drawer-layer">
            <button className="drawer-backdrop" aria-label="Закрити" onClick={closeAll} />
            <section className="drawer" role="dialog" aria-label={d.v === "story" ? "Історія" : "Матеріал"}>
              <header className="drawer-head">
                {i > 0 && (
                  <IconButton aria-label="Назад" onClick={closeTop}>
                    <Icon n="back" s={20} />
                  </IconButton>
                )}
                <h3>{d.v === "play" ? story(storyOf(d.id)).title : d.v === "story" ? story(d.id).title : "Історія"}</h3>
                {d.v === "story" && (() => {
                  const fav = data.favs.includes(d.id)
                  return (
                    <IconButton
                      className="fav"
                      active={fav}
                      aria-label={fav ? "Видалити з вибраного" : "Додати до вибраного"}
                      onClick={() => act.toggleFav(d.id)}
                    >
                      <Icon n="star" s={20} fill={fav} />
                    </IconButton>
                  )
                })()}
                <IconButton aria-label="Закрити" onClick={closeAll}>
                  <Icon n="close" s={20} />
                </IconButton>
              </header>
              <div key={`${i}:${d.v === "story" ? d.id : d.v === "play" ? `${d.id}:${d.text}` : ""}`} className="drawer-body">
                {d.v === "story" ? renderStory(d) : d.v === "play" ? renderPlay(d) : null}
              </div>
            </section>
          </div>
        )
      })()}
    </aside>
  )
}
