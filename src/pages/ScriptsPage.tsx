import { Composer } from "@scm/platform/components/Composer"
import { useState } from "react"
import { Button } from "../components/Button"
import { Select } from "../components/Select"
import { Segmented } from "../components/Segmented"
import { Checkbox } from "../components/Checkbox"
import { IconButton } from "../components/IconButton"
import { LinkButton } from "../components/LinkButton"
import { Icon, Modal, Popover, toast } from "../ui"
import { useActions, useMe, useStore } from "../store"
import {
  stories,
  story,
  storyMedia,
  frag,
  mat,
  materials,
  fragStart,
  fragEnd,
  fragments,
} from "../data"
import { fmt, dt, plural, search, parseScript, type ParsedScene } from "../lib"
import type { Script, ScriptParams } from "../types"

const EMPTY_PARAMS: ScriptParams = {
  place: "",
  period: "",
  show: "",
  steps: [""],
  housing: "",
  area: "",
  ageFrom: "",
  ageTo: "",
  gender: "any",
}
const HOUSING = ["Підвал", "Укриття", "Квартира", "Приватний будинок", "Гуртожиток", "Тимчасове житло"]
const AREAS = ["Місто", "Селище", "Село", "Прифронтова територія"]

/** Запит за замовчуванням, якщо поле порожнє. */
const DEFAULT_PROMPT = "Короткий огляд історій"

const moveItem = <T,>(arr: T[], from: number, to: number) => {
  const next = arr.slice()
  const [it] = next.splice(from, 1)
  next.splice(to, 0, it)
  return next
}

/** Напрям сценарію береться з «Що показати», інакше з місця й періоду. */
const promptOf = (x: ScriptParams) =>
  x.show.trim() || [x.place, x.period].map((v) => v.trim()).filter(Boolean).join(", ") || DEFAULT_PROMPT

/** Параметри наявного сценарію; для старих, де їх не збережено, відновлюються з тексту. */
const paramsOf = (sc: Script): ScriptParams => {
  if (sc.params) return { ...sc.params, steps: sc.params.steps.length ? sc.params.steps : [""] }
  const ps = parseScript(sc.body)
  const v = Object.fromEntries(ps?.params ?? [])
  const [ageFrom = "", ageTo = ""] = (v["Вік спікерів"] ?? "").replace(/[^\d–]/g, "").split("–")
  const prompt = sc.prompt === DEFAULT_PROMPT || v["Місце"] || v["Дата / період"] ? "" : sc.prompt
  return {
    place: v["Місце"] ?? "",
    period: v["Дата / період"] ?? "",
    show: v["Що показати"] ?? prompt,
    steps: ps?.plan.length ? ps.plan : [""],
    housing: v["Житлові умови"] ?? "",
    area: v["Місцевість"] ?? "",
    ageFrom,
    ageTo,
    gender: v["Стать спікерів"] === "жінки" ? "f" : v["Стать спікерів"] === "чоловіки" ? "m" : "any",
  }
}

/** Джерела наявного сценарію; для старих — фрагменти, з яких складені його сцени. */
const pickedOf = (sc: Script) => {
  if (sc.picked) return sc.picked
  const titles = new Set(parseScript(sc.body)?.scenes.map((x) => x.title))
  return {
    stories: [],
    frags: fragments.filter((f) => sc.sources.includes(f.mid) && titles.has(f.desc)).map((f) => f.id),
  }
}

const TYPE_ICON = { video: "video", audio: "audio", text: "file" } as const

type Props = {
  /** Обрані історії та фрагменти — спільний стан із правою бібліотекою. */
  storySel: string[]
  fragSel: string[]
  /** Усі фрагменти-джерела (з обраних історій і фрагментів) — те, з чого збирається сценарій. */
  scriptIds: string[]
  canScript: boolean
  onToggleStory: (id: string) => void
  onToggleFrag: (id: string) => void
  onClearSources: () => void
  /** Замінити вибрані джерела (під час створення нового на основі наявного). */
  onSetSources: (stories: string[], frags: string[]) => void
  /** Відкритий сценарій (керується ззовні, щоб його можна було відкрити з лівої панелі). */
  openId: string | null
  /** Відкрити фрагмент у плеєрі правої панелі. */
  onOpenSource?: (mid: string, t: number, e: number) => void
  onOpenId: (id: string | null) => void
}

/** Сторінка «Сценарії»: поле запиту з джерелами та історія згенерованих сценаріїв. */
export function ScriptsPage(p: Props) {
  const { data } = useMe()
  const a = useActions()
  const { state } = useStore()
  const status = state.settings.storyStatus
  const [busy, setBusy] = useState(false)
  const [picker, setPicker] = useState(false)
  const [q, setQ] = useState("")
  const openId = p.openId
  const setOpenId = p.onOpenId
  const [params, setParams] = useState<ScriptParams>(EMPTY_PARAMS)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filtersCount =
    [params.housing, params.area].filter(Boolean).length +
    (params.ageFrom || params.ageTo ? 1 : 0) +
    (params.gender !== "any" ? 1 : 0)
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const [dragOver, setDragOver] = useState<number | null>(null)
  const [focusStep, setFocusStep] = useState<number | null>(null)
  const addStep = (at: number) => {
    setParams((x) => ({ ...x, steps: [...x.steps.slice(0, at), "", ...x.steps.slice(at)] }))
    setFocusStep(at)
  }
  const setP = <K extends keyof ScriptParams>(k: K, v: ScriptParams[K]) => setParams((x) => ({ ...x, [k]: v }))
  /* сценарій, на основі якого заповнено форму; сам він не змінюється */
  const [baseId, setBaseId] = useState<string | null>(null)
  const [confirmDel, setConfirmDel] = useState(false)
  const [menu, setMenu] = useState(false)
  const base = data.scripts.find((s) => s.id === baseId) ?? null
  const startFrom = (sc: Script) => {
    const picked = pickedOf(sc)
    const next = paramsOf(sc)
    p.onSetSources(picked.stories, picked.frags)
    setParams(next)
    setFiltersOpen(Boolean(next.housing || next.area || next.ageFrom || next.ageTo || next.gender !== "any"))
    setBaseId(sc.id)
    setOpenId(null)
  }
  const cancelBase = () => {
    setBaseId(null)
    setParams(EMPTY_PARAMS)
    p.onClearSources()
    setOpenId(baseId)
  }

  const sourcesCount = p.storySel.length + p.fragSel.length
  const hasSources = p.scriptIds.length > 0

  const generate = () => {
    if (busy) return
    /* без вибраних джерел фрагменти добираються автоматично за параметрами */
    const query = [params.show, params.place, params.period, ...params.steps, params.housing, params.area].join(" ")
    const ids = hasSources ? p.scriptIds : search(query, status).slice(0, 6).map((h) => h.fid)
    setBusy(true)
    setTimeout(() => {
      const sc = a.genScript(promptOf(params), ids, params, { stories: p.storySel, frags: p.fragSel })
      setBusy(false)
      setBaseId(null)
      setParams(EMPTY_PARAMS)
      setOpenId(sc.id)
    }, 900)
  }

  const open = data.scripts.find((s) => s.id === openId) ?? null

  /* ---------- сценарій відкрито ---------- */
  if (open) {
    return (
      <div className="chat-scroll">
        <div className="sc-page is-detail">
          <header className="sc-head">
            <div className="sc-title-row">
              <IconButton size="sm" className="sc-back" aria-label="До нового сценарію" onClick={() => setOpenId(null)}>
                <Icon n="back" s={20} />
              </IconButton>
              <h1 className="sc-h1">{open.title}</h1>
              <div className="sc-more" onKeyDown={(e) => e.key === "Escape" && setMenu(false)}>
                <IconButton
                  aria-label="Дії зі сценарієм"
                  aria-haspopup="menu"
                  aria-expanded={menu}
                  /* інакше клік по кнопці спершу закриє меню як «клік повз», а тоді відкриє знову */
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={() => setMenu(!menu)}
                >
                  <span aria-hidden>⋯</span>
                </IconButton>
                <Popover open={menu} onClose={() => setMenu(false)} className="sc-menu">
                  <div className="pop-list" role="menu">
                    {p.canScript && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenu(false)
                          startFrom(open)
                        }}
                      >
                        <Icon n="spark" s={16} />
                        Створити новий на основі
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenu(false)
                        navigator.clipboard?.writeText(open.body)
                        toast("Текст сценарію скопійовано")
                      }}
                    >
                      <Icon n="copy" s={16} />
                      Копіювати текст
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="is-danger"
                      onClick={() => {
                        setMenu(false)
                        setConfirmDel(true)
                      }}
                    >
                      <Icon n="trash" s={16} />
                      Видалити
                    </button>
                  </div>
                </Popover>
              </div>
            </div>
            <p className="sc-meta">
              {dt(open.created)} · {open.sources.length} {plural(open.sources.length, "джерело", "джерела", "джерел")}
            </p>
          </header>
          <ScriptView script={open} onOpenSource={p.onOpenSource} />
        </div>
        {confirmDel && (
          <Modal
            title="Видалити сценарій?"
            onClose={() => setConfirmDel(false)}
            foot={
              <>
                <Button onClick={() => setConfirmDel(false)}>Скасувати</Button>
                <Button
                  variant="danger"
                  onClick={() => {
                    a.deleteScript(open.id)
                    setConfirmDel(false)
                    setOpenId(null)
                    toast("Сценарій видалено")
                  }}
                >
                  Видалити
                </Button>
              </>
            }
          >
            <p>«{open.title}» буде видалено без можливості відновлення.</p>
          </Modal>
        )}
      </div>
    )
  }

  /* ---------- вибір джерел ---------- */
  const pickable = stories.filter(
    (s) =>
      status[s.id] === "Відкрита" &&
      (!q.trim() || s.title.toLowerCase().includes(q.trim().toLowerCase())),
  )

  return (
    <div className="chat-scroll">
      <div className="sc-page">
        <h1 className="sc-h1">{base ? "Новий сценарій" : "Сценарії"}</h1>
        {base && (
          <div className="sc-base">
            <span>На основі «{base.title}». Оригінал не зміниться.</span>
            <LinkButton onClick={cancelBase}>Скасувати</LinkButton>
          </div>
        )}

        <Composer
          action={
            <>
              <Button
                variant="primary"
                disabled={!p.canScript || busy}
                onClick={generate}
              >
                <Icon n="spark" s={14} />
                {busy ? "Генерація…" : "Згенерувати"}
              </Button>
            </>
          }
        >
      <div className="sc-params-grid">
        <label className="sc-field is-wide">
          <span>Що показати</span>
          <textarea className="sc-search sc-grow" rows={2} value={params.show} placeholder="Теми, акценти, настрій" onChange={(e) => setP("show", e.target.value)} />
        </label>
        <label className="sc-field">
          <span>Місце</span>
          <input className="sc-search" value={params.place} placeholder="Напр., Лисичанськ" onChange={(e) => setP("place", e.target.value)} />
        </label>
        <label className="sc-field">
          <span>Дата або період</span>
          <input className="sc-search" value={params.period} placeholder="Напр., зима 2022–2023" onChange={(e) => setP("period", e.target.value)} />
        </label>
        <div className="sc-field is-wide">
          <span>Послідовність дій</span>
          <ol className="sc-steps">
            {params.steps.map((st, i) => (
              <li
                key={i}
                className={dragOver === i && dragFrom !== null && dragFrom !== i ? "is-over" : undefined}
                draggable={dragFrom === i}
                onDragOver={(e) => {
                  if (dragFrom === null) return
                  e.preventDefault()
                  setDragOver(i)
                }}
                onDrop={() => {
                  if (dragFrom === null || dragFrom === i) return
                  setP("steps", moveItem(params.steps, dragFrom, i))
                  setDragFrom(null)
                  setDragOver(null)
                }}
                onDragEnd={() => {
                  setDragFrom(null)
                  setDragOver(null)
                }}
              >
                <span
                  className="sc-grip"
                  aria-hidden
                  onPointerDown={() => setDragFrom(i)}
                  onPointerUp={() => setDragFrom(null)}
                >
                  ⋮⋮
                </span>
                <span className="sc-step-n">{i + 1}</span>
                <input
                  className="sc-search"
                  value={st}
                  autoFocus={focusStep === i}
                  placeholder={i === 0 ? "Напр., початок обстрілів" : "Наступний крок"}
                  aria-label={`Крок ${i + 1}`}
                  onChange={(e) => setP("steps", params.steps.map((x, j) => (j === i ? e.target.value : x)))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && st.trim()) {
                      e.preventDefault()
                      addStep(i + 1)
                    }
                  }}
                />
                <IconButton
                  size="sm"
                  aria-label={`Видалити крок ${i + 1}`}
                  onClick={() => setP("steps", params.steps.filter((_, j) => j !== i))}
                >
                  <Icon n="close" s={14} />
                </IconButton>
              </li>
            ))}
          </ol>
          <Button size="sm" className="sc-quiet sc-add-step" onClick={() => addStep(params.steps.length)}>
            <Icon n="plus" s={14} />
            Додати крок
          </Button>
        </div>
        <div className="sc-field is-wide sc-filters">
          <button
            type="button"
            className="sc-params-toggle"
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((o) => !o)}
          >
            <Icon n="down" s={14} />
            Фільтри спікерів{filtersCount > 0 ? ` · ${filtersCount}` : ""}
          </button>
          {filtersOpen && (
            <div className="sc-params-grid">
          <div className="sc-field">
            <span>Житлові умови</span>
            <Select aria-label="Житлові умови" anyLabel="Будь-які" options={HOUSING} value={params.housing} onChange={(v) => setP("housing", v)} />
          </div>
          <div className="sc-field">
            <span>Місцевість</span>
            <Select aria-label="Місцевість" anyLabel="Будь-яка" options={AREAS} value={params.area} onChange={(v) => setP("area", v)} />
          </div>
          <div className="sc-field">
            <span>Вік спікерів</span>
            <div className="sc-age">
              <input className="sc-search" inputMode="numeric" aria-label="Вік від" placeholder="від" value={params.ageFrom} onChange={(e) => setP("ageFrom", e.target.value.replace(/\D/g, "").slice(0, 3))} />
              <input className="sc-search" inputMode="numeric" aria-label="Вік до" placeholder="до" value={params.ageTo} onChange={(e) => setP("ageTo", e.target.value.replace(/\D/g, "").slice(0, 3))} />
            </div>
          </div>
          <div className="sc-field">
            <span>Стать спікерів</span>
            <Segmented
              className="lib-seg"
              aria-label="Стать спікерів"
              value={params.gender}
              onChange={(v) => setP("gender", v)}
              options={[
                { value: "any", label: "Будь-яка" },
                { value: "f", label: "Жінки" },
                { value: "m", label: "Чоловіки" },
              ]}
            />
          </div>
            </div>
          )}
        </div>
        <div className="sc-field is-wide">
          <span>Джерела{sourcesCount > 0 ? ` · ${sourcesCount}` : ""}</span>
          {sourcesCount > 0 && (
            <div className="sc-sources-row">
              {p.storySel.slice(0, 6).map((id) => (
                <span key={id} className="sc-src">
                  <span>{story(id).title}</span>
                  <button aria-label="Прибрати джерело" onClick={() => p.onToggleStory(id)}>
                    <Icon n="close" s={12} />
                  </button>
                </span>
              ))}
              {p.fragSel.slice(0, Math.max(0, 6 - p.storySel.length)).map((fid) => {
                const f = frag(fid)
                return (
                  <span key={fid} className="sc-src">
                    <span>
                      {mat(f.mid).story} · {fmt(fragStart(f))}–{fmt(fragEnd(f))}
                    </span>
                    <button aria-label="Прибрати фрагмент" onClick={() => p.onToggleFrag(fid)}>
                      <Icon n="close" s={12} />
                    </button>
                  </span>
                )
              })}
              {sourcesCount > 6 && (
                <span className="sc-src is-more">+{sourcesCount - 6} ще</span>
              )}
            </div>
          )}
          <Button size="sm" className="sc-quiet sc-add-source" onClick={() => setPicker(true)}>
            <Icon n="plus" s={14} />
            Додати джерела
          </Button>
        </div>
      </div>
        </Composer>

        {!p.canScript && (
          <p className="locknote">
            <Icon n="lock" s={13} /> Генерація сценаріїв — з Розширеною роллю
          </p>
        )}

      </div>

      {picker && (
        <Modal
          wide
          title="Джерела для сценарію"
          onClose={() => setPicker(false)}
          foot={
            <>
              <Button onClick={p.onClearSources} disabled={sourcesCount === 0}>
                Очистити
              </Button>
              <Button variant="primary" onClick={() => setPicker(false)}>
                Готово{sourcesCount > 0 ? ` · ${sourcesCount}` : ""}
              </Button>
            </>
          }
        >
          <input
            className="sc-search"
            placeholder="Знайти історію…"
            value={q}
            autoFocus
            onChange={(e) => setQ(e.target.value)}
          />
          <ul className="sc-pick">
            {pickable.map((s) => {
              const kinds = Array.from(
                new Set(storyMedia(s.id).map((m) => m.kind)),
              )
              return (
                <li key={s.id}>
                  <Checkbox
                    checked={p.storySel.includes(s.id)}
                    onChange={() => p.onToggleStory(s.id)}
                  >
                    <em className="sc-pick-title">{s.title}</em>
                  </Checkbox>
                  <span className="found-meta">
                    {kinds.map((k) => (
                      <Icon key={k} n={TYPE_ICON[k]} s={14} />
                    ))}
                  </span>
                </li>
              )
            })}
            {pickable.length === 0 && <li className="muted">Нічого не знайдено</li>}
          </ul>
        </Modal>
      )}
    </div>
  )
}

const toSec = (t: string) => {
  const [m, x] = t.split(":").map(Number)
  return m * 60 + x
}

function SceneSource({ sc, onOpen }: { sc: ParsedScene; onOpen?: (mid: string, t: number, e: number) => void }) {
  const m = sc.screen.match(/^(.+?) — «(.+?)»(?:, (\d+:\d{2}) [—–-] (\d+:\d{2}))?\.?$/)
  if (!m) return sc.screen ? <p className="sc-source">{sc.screen}</p> : null
  const [, kind, title, from, to] = m
  const mt = materials.find((x) => x.title === title)
  return (
    <div className="sc-source">
      <Icon n={mt ? TYPE_ICON[mt.kind] : "video"} s={14} />
      <span className="sc-source-kind">{kind}</span>
      <span className="sc-source-title">«{title}»</span>
      {from && to && mt && onOpen ? (
        <button type="button" className="sc-source-time is-link" title="Відкрити в плеєрі" onClick={() => onOpen(mt.id, toSec(from), toSec(to))}>
          <Icon n="play" s={11} fill />
          {from}–{to}
        </button>
      ) : (
        from && to && <span className="sc-source-time">{from}–{to}</span>
      )}
    </div>
  )
}

/** Сценарій у структурованому вигляді: параметри, план, сцени з джерелами та цитатами. */
function ScriptView({
  script,
  onOpenSource,
}: {
  script: { body: string }
  onOpenSource?: (mid: string, t: number, e: number) => void
}) {
  const ps = parseScript(script.body)
  if (!ps) return <pre className="scriptout">{script.body}</pre>
  return (
    <div className="sc-doc">
      {ps.prompt && <p className="sc-direction">{ps.prompt}</p>}
      {ps.params.length > 0 && (
        <div className="sc-chips">
          {ps.params.map(([k, v]) => (
            <span key={k} className="sc-chip">
              <b>{k}</b> {v}
            </span>
          ))}
        </div>
      )}
      {ps.plan.length > 0 && (
        <section className="sc-block">
          <h2 className="sc-sub">План дій</h2>
          <ol className="sc-plan">
            {ps.plan.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ol>
        </section>
      )}
      {ps.intro && (
        <section className="sc-block">
          <h2 className="sc-sub">Вступ</h2>
          <p className="sc-voice">{ps.intro}</p>
        </section>
      )}
      {ps.scenes.map((sc) => (
        <article key={sc.n} className="sc-scene">
          <h3>{sc.title}</h3>
          <SceneSource sc={sc} onOpen={onOpenSource} />
          {sc.quote && (
            <blockquote className="sc-quote">
              <b>{sc.speaker}</b>
              «{sc.quote}»
            </blockquote>
          )}
        </article>
      ))}
      {ps.outro && (
        <section className="sc-block">
          <h2 className="sc-sub">Фінал</h2>
          <p className="sc-voice">{ps.outro}</p>
        </section>
      )}
    </div>
  )
}
