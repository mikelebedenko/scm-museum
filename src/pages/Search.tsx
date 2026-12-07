import { ChatSidebar } from "@scm/platform/components/ChatSidebar"
import { Composer } from "@scm/platform/components/Composer"
import { Dots } from "@scm/platform/components/Feedback"
import { Logo } from "../components/Logo"
import { Segmented } from "../components/Segmented"
import { Checkbox } from "../components/Checkbox"
import { FilterButton } from "../components/FilterButton"
import { LinkButton } from "../components/LinkButton"
import { Button } from "../components/Button"
import { Chip } from "../components/Chip"
import { IconButton } from "../components/IconButton"
import { useEffect, useMemo, useRef, useState } from "react"
import { useMe, useStore, useActions } from "../store"
import { LibPanel } from "./LibPanel"
import { ScriptsPage } from "./ScriptsPage"
import { Icon, Popover, Modal, Empty, toast, Tip } from "../ui"
import {
  SUGGESTIONS,
  LANG,
  thumbUrl,
  frag,
  mat,
  fragStart,
  fragEnd,
  fragQuote,
  stories,
  storyCover,
  storyMedia,
  story,
  RUBRICS,
  fragments,
} from "../data"
import { fmt, range, dShort, dt, plural } from "../lib"
import { TagPicker, UserTagChips, TagFilter, LangFilter } from "./shared"
import { TagsModal, FavoritesModal } from "./Library"
import type { Msg } from "../types"

export default function Search() {
  const { state } = useStore()
  const { data, perms } = useMe()
  const a = useActions()
  const chat = data.chats.find((c) => c.id === data.active) ?? null
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [pick, setPick] = useState<string | null>(null)
  const [hist, setHist] = useState(false)
  const [hq, setHq] = useState("")
  const end = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const userRef = useRef<HTMLDivElement>(null)
  const [type, setType] = useState<"all" | "audio" | "video">("all")
  const [lang, setLang] = useState<string[]>([])
  const [tagF, setTagF] = useState<string[]>([])
  const [sel, setSel] = useState<string[]>([])
  const [storySel, setStorySel] = useState<string[]>([])
  const [libOpen, setLibOpen] = useState(true)
  const [view, setView] = useState<"chat" | "scripts">("chat")
  const [scriptOpenId, setScriptOpenId] = useState<string | null>(null)
  const [playReq, setPlayReq] = useState<{ id: string; t: number; e: number; n: number } | null>(
    null,
  )
  const [favOnly, setFavOnly] = useState(false)
  const [tagsM, setTagsM] = useState(false)
  const status = state.settings.storyStatus

  const aiMsgs = chat?.msgs.filter((m) => m.role === "ai") ?? []
  const active: Msg | undefined =
    aiMsgs.find((m) => m.id === pick) ?? aiMsgs[aiMsgs.length - 1]
  const [side, setSide] = useState(true)
  const [filtersOpen, setFiltersOpen] = useState(false)
  useEffect(() => {
    userRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [chat?.msgs.length, busy])

  const taRef = useRef<HTMLTextAreaElement>(null)
  // ширина смуги прокрутки: поле запиту вирівнюється з картками
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const sync = () => el.parentElement?.style.setProperty("--sbw", `${el.offsetWidth - el.clientWidth}px`)
    sync()
    const ro = new ResizeObserver(sync)
    ro.observe(el)
    return () => ro.disconnect()
  })
  const newChat = () => {
    setView("chat")
    setTimeout(() => taRef.current?.focus(), 50)
    // порожній чат не дублюємо: просто переводимо фокус на поле запиту
    if (chat && chat.msgs.length === 0) return
    a.newChat()
    setPick(null)
  }

  const send = (text: string, force = false) => {
    if (!text.trim() || busy) return
    setBusy(true)
    setInput("")
    setPick(null)
    a.sendQuery(text.trim(), chat?.id ?? null, force, () => setBusy(false))
  }

  // BR-03: приховуємо фрагменти історій, що перестали бути «Відкрита»
  const isOpen = (h: { fid: string }) =>
    status[mat(frag(h.fid).mid).storyId] === "Відкрита"
  const matches = (h: { fid: string }) => {
    const f = frag(h.fid)
    const m = mat(f.mid)
    if (type !== "all" && m.kind !== type) return false
    if (lang.length && !lang.includes(m.lang)) return false
    if (favOnly && !data.favs.includes(m.storyId)) return false
    return tagF.every((t) =>
      t.startsWith("my:")
        ? (data.assign[m.storyId] ?? []).includes(t.slice(3))
        : m.tags.includes(t) || f.tags.includes(t),
    )
  }
  const visibleHits = (m: Msg) => (m.hits ?? []).filter(isOpen).filter(matches)
  const hiddenCount = (m: Msg) => (m.hits ?? []).filter((h) => !isOpen(h)).length
  const picked = sel
  const storyFragments = fragments
    .filter((f) => storySel.includes(mat(f.mid).storyId))
    .map((f) => f.id)
  const scriptIds = Array.from(new Set([...picked, ...storyFragments]))
  const filtersOn =
    type !== "all" || lang.length > 0 || tagF.length > 0 || favOnly
  const toggleSel = (id: string) =>
    setSel((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]))
  const toggleTag = (t: string) =>
    setTagF((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))
  const histChats = data.chats.filter(
    (c) =>
      !hq.trim() ||
      c.title.toLowerCase().includes(hq.toLowerCase()) ||
      c.msgs.some((m) =>
        (m.text + (m.answer ?? "")).toLowerCase().includes(hq.toLowerCase()),
      ),
  )
  const snippet = (c: typeof data.chats[number]) => {
    const m = c.msgs.find((x) =>
      (x.text + (x.answer ?? "")).toLowerCase().includes(hq.toLowerCase()),
    )
    return m ? (m.text || m.answer || "").slice(0, 70) : ""
  }

  const clearSel = () => {
    setSel([])
    setStorySel([])
  }
  const toggleStory = (id: string) =>
    setStorySel((cur) =>
      cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id],
    )
  const empty = !chat || chat.msgs.length === 0
  const aiCan = perms.has("ai")

  const composer = (
    <Composer
      send={{ label: "Шукати", disabled: busy || !input.trim(), onClick: () => send(input) }}
    >
      <textarea
        ref={taRef}
        value={input}
        placeholder="Запитайте про історії архіву…"
        rows={2}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault()
            send(input)
          }
        }}
      />
    </Composer>
  )

  /* фрагменти однієї історії — в одній картці */
  const renderStoryHits = (m: Msg, storyId: string, hits: { fid: string; score: number }[]) => {
    // у картці фрагменти йдуть за часом, а картки — за релевантністю
    const rows = hits
      .map((h) => ({ f: frag(h.fid), mm: mat(frag(h.fid).mid) }))
      .sort((x, y) => x.mm.id.localeCompare(y.mm.id) || fragStart(x.f) - fragStart(y.f))
    const first = rows[0].mm
    const fav = data.favs.includes(storyId)
    const open = ({ f, mm }: (typeof rows)[number]) => {
      setLibOpen(true)
      setPlayReq({ id: mm.id, t: fragStart(f), e: fragEnd(f), n: Date.now() })
    }
    const oneMaterial = rows.every((r) => r.mm.id === first.id)
    return (
      <article key={storyId} className="hitcard">
        <header className="hitcard-head">
          <span className="hitcard-ico">
            <Icon n={first.kind === "text" ? "file" : first.kind} s={20} />
          </span>
          <div className="hitcard-title">
            <button type="button" onClick={() => open(rows[0])}>
              {first.story}
            </button>
            <span>
              {[
                first.kind === "video" ? "Відео" : first.kind === "audio" ? "Аудіо" : "Текст",
                first.speaker,
                `${rows.length} ${plural(rows.length, "фрагмент", "фрагменти", "фрагментів")}`,
              ].join(" · ")}
            </span>
          </div>
          <IconButton
            size="sm"
            className="fav"
            active={fav}
            aria-label={fav ? "Видалити історію з вибраного" : "Додати історію до вибраного"}
            onClick={() => {
              a.toggleFav(storyId)
              toast(fav ? "Історію видалено з вибраного" : "Історію додано до вибраного")
            }}
          >
            <Icon n="star" s={16} fill={fav} />
          </IconButton>
        </header>
        <ul className="hitcard-list">
          {rows.map((r) => {
            const key = `${m.id}:${r.f.id}`
            return (
              <li key={r.f.id}>
                <div className="hitcard-row">
                  <button type="button" className="hitcard-time" onClick={() => open(r)}>
                    <Icon n="play" s={10} fill />
                    {fmt(fragStart(r.f))} – {fmt(fragEnd(r.f))}
                  </button>
                  {!oneMaterial && <span className="hit-mat">{r.mm.title}</span>}
                  <span className="grow" />
                  <IconButton
                    size="sm"
                    active={data.ratings[key] === "rel"}
                    aria-pressed={data.ratings[key] === "rel"}
                    aria-label="Релевантно"
                    onClick={() => a.rate(key, "rel")}
                  >
                    <Icon n="up" s={14} />
                  </IconButton>
                  <IconButton
                    size="sm"
                    className="dn bad"
                    active={data.ratings[key] === "irrel"}
                    aria-pressed={data.ratings[key] === "irrel"}
                    aria-label="Нерелевантно"
                    onClick={() => a.rate(key, "irrel")}
                  >
                    <Icon n="up" s={14} />
                  </IconButton>
                </div>
                <p className="hit-quote" onClick={() => open(r)}>
                  «{fragQuote(r.f)}»
                </p>
              </li>
            )
          })}
        </ul>
      </article>
    )
  }

  const lastUserId = [...(chat?.msgs ?? [])].reverse().find((m) => m.role === "user")?.id
  const thread = (
    <div className="thread2">
      {chat?.msgs.map((m) => {
        if (m.role === "user")
          return (
            <div
              key={m.id}
              className="bubble msg-user"
              ref={m.id === lastUserId ? userRef : undefined}
            >
              {m.text}
            </div>
          )
        const vis = visibleHits(m)
        const hid = hiddenCount(m)
        return (
          <section key={m.id} className="msg-ai">
            {m.status === "error" && (
              <div className="state err">
                <Icon n="alert" />
                Не вдалося отримати результати пошуку.
                <Button size="sm" onClick={() => send(m.query ?? "", true)}>
                  Повторити
                </Button>
              </div>
            )}
            {m.status === "empty" && (
              <div className="state">
                <Icon n="search" />
                Релевантних історій не знайдено. Спробуйте інші слова.
              </div>
            )}
            {m.answer && (
              <p className="aitext">
                <Icon n="spark" s={14} /> {m.answer}
              </p>
            )}
            {m.status === "ok" && (
              <>
                {!m.answer && !aiCan && (
                  <p className="locknote">
                    <Icon n="lock" s={13} /> Відповідь ШІ — з Розширеною роллю
                  </p>
                )}
                {hid > 0 && (
                  <div className="banner">
                    <Icon n="lock" s={14} />
                    {hid} фрагм. приховано: історію більше не позначено як «Відкрита».
                  </div>
                )}
                {vis.length > 0 && (
                  <p className="hits-sum">
                    {vis.length} {plural(vis.length, "фрагмент", "фрагменти", "фрагментів")}
                    {" з "}
                    {new Set(vis.map((h) => mat(frag(h.fid).mid).storyId)).size}{" "}
                    {plural(
                      new Set(vis.map((h) => mat(frag(h.fid).mid).storyId)).size,
                      "історії",
                      "історій",
                      "історій",
                    )}
                  </p>
                )}
                <div className="hits">
                  {Array.from(new Set(vis.map((h) => mat(frag(h.fid).mid).storyId))).map((sid) =>
                    renderStoryHits(m, sid, vis.filter((h) => mat(frag(h.fid).mid).storyId === sid)),
                  )}
                  {vis.length === 0 && (
                    <p className="muted">Нічого не відповідає фільтрам.</p>
                  )}
                </div>
              </>
            )}
          </section>
        )
      })}
      {busy && (
        <div className="state">
          <Dots inline />{" "}
          Шукаю в архіві…
        </div>
      )}
      <div ref={end} />
    </div>
  )

  const visibleChats = data.chats.filter(
    (c) => c.msgs.length > 0,
  )

  return (
    <div className={`shell ${side ? "" : "side-rail"} ${libOpen ? "" : "lib-off"}`}>
      <ChatSidebar
        chats={visibleChats}
        activeId={view === "chat" ? (data.active ?? "") : ""}
        open={side}
        onOpenChange={setSide}
        onSelect={(id) => {
          a.setActive(id)
          setPick(null)
          setView("chat")
        }}
        onNew={newChat}
        onDelete={(id) => {
          a.deleteChat(id)
          setPick(null)
        }}
        sectionsLabel="Робочі матеріали"
        sections={[
          {
            id: "scripts",
            icon: "file",
            label: "Сценарії",
            count: data.scripts.length,
            active: view === "scripts" && !scriptOpenId,
            onClick: () => {
              setScriptOpenId(null)
              setView("scripts")
            },
          },
        ]}
      />

      <main className="main" aria-label={view === "scripts" ? "Сценарії" : "Пошуковий чат"}>
        {view === "scripts" ? (
          <ScriptsPage
            storySel={storySel}
            fragSel={sel}
            scriptIds={scriptIds}
            canScript={perms.has("script")}
            onToggleStory={toggleStory}
            onToggleFrag={toggleSel}
            onClearSources={clearSel}
            onSetSources={(stories, frags) => {
              setStorySel(stories)
              setSel(frags)
            }}
            openId={scriptOpenId}
            onOpenId={setScriptOpenId}
            onOpenSource={(id, t, e) => {
              setLibOpen(true)
              setPlayReq({ id, t, e, n: Date.now() })
            }}
          />
        ) : (
          <>
            <div className="chat-scroll" ref={scrollRef}>
              <div className="chat-col">
                {empty ? (
                  <div className="home">
                    <div className="home-logo">
                      <Logo size={56} />
                    </div>
                    <h1>Що шукаєте в архіві?</h1>
                    {!aiCan && (
                      <p className="locknote">
                        <Icon n="lock" s={13} /> Відповіді ШІ — з Розширеною роллю.
                      </p>
                    )}
                  </div>
                ) : (
                  thread
                )}
              </div>
            </div>
            <div className="chat-dock">
              <div className="chat-col">
                {composer}
              </div>
            </div>
          </>
        )}
      </main>

      <LibPanel
        storySel={storySel}
        selSummary={
          scriptIds.length > 0
            ? [
                storySel.length ? `${storySel.length} іст.` : "",
                picked.length ? `${picked.length} фрагм.` : "",
              ]
                .filter(Boolean)
                .join(" · ")
            : ""
        }
        canScript={perms.has("script")}
        open={libOpen}
        onToggle={() => setLibOpen(!libOpen)}
        fragSel={sel}
        playReq={playReq}
        onToggleStory={toggleStory}
        onToggleFrag={toggleSel}
        onSetStories={(ids, on) =>
          setStorySel((cur) =>
            on
              ? Array.from(new Set([...cur, ...ids]))
              : cur.filter((x) => !ids.includes(x)),
          )
        }
        onClear={clearSel}
        onToScript={(id) => {
          setStorySel((cur) => (cur.includes(id) ? cur : [...cur, id]))
          setScriptOpenId(null)
          setView("scripts")
        }}
        onManageTags={() => setTagsM(true)}
        scripts={view === "scripts" ? { openId: scriptOpenId, onOpen: setScriptOpenId } : undefined}
      />

      {tagsM && <TagsModal onClose={() => setTagsM(false)} />}
    </div>
  )
}

function BrowseStory({
  story,
  selected,
  onToggle,
  onOpen,
}: {
  story: typeof stories[number]
  selected: boolean
  onToggle: () => void
  onOpen: (id: string) => void
}) {
  const { data } = useMe()
  const a = useActions()
  const cover = storyCover(story.id)
  const fav = data.favs.includes(story.id)

  return (
    <article className={`story-card ${selected ? "selected" : ""}`}>
      <Checkbox
        className="story-select"
        title="Додати історію до сценарію"
        checked={selected}
        onChange={onToggle}
      >
        <em>До сценарію</em>
      </Checkbox>
      <button
        className="story-cover"
        onClick={() => onOpen(cover.id)}
        aria-label={`Відкрити історію ${story.title}`}
      >
        <img
          src={thumbUrl(cover.id, 640, 360)}
          alt=""
          loading="lazy"
          onError={(e) => {
            e.currentTarget.style.visibility = "hidden"
          }}
        />
        <span className="story-open">
          <Icon n="play" s={15} fill />
          Відкрити
        </span>
      </button>
      <div className="story-card-body">
        <header>
          <div>
            <span className="story-label">ІСТОРІЯ</span>
            <h3>
              <button className="hlink" onClick={() => onOpen(cover.id)}>
                {story.title}
              </button>
            </h3>
          </div>
        </header>
        <p>{story.summary}</p>
        <div className="chips">
          {story.tags.slice(0, 3).map((tag) => (
            <Chip key={tag}>{tag}</Chip>
          ))}
          <UserTagChips storyId={story.id} />
          <TagPicker storyId={story.id} />
        </div>
        <footer className="story-actions">
          <Button
            size="sm"
            variant={fav ? "primary" : "default"}
            onClick={() => {
              a.toggleFav(story.id)
              toast(
                fav
                  ? "Історію видалено з вибраного"
                  : "Історію додано до вибраного",
              )
            }}
          >
            <Icon n="star" s={14} fill={fav} />
            {fav ? "У вибраному" : "Додати у вибране"}
          </Button>
          <LinkButton onClick={() => onOpen(cover.id)}>
            Переглянути історію
          </LinkButton>
        </footer>
      </div>
    </article>
  )
}

export { range }
