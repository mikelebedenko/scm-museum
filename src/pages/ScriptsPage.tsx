import { Composer } from "@scm/platform/components/Composer"
import { useState } from "react"
import { Button } from "../components/Button"
import { Select } from "../components/Select"
import { Segmented } from "../components/Segmented"
import { Checkbox } from "../components/Checkbox"
import { IconButton } from "../components/IconButton"
import { Icon, Modal, toast } from "../ui"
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
} from "../data"
import { fmt, dt, plural, search, parseScript, editScript, type ParsedScene } from "../lib"
import type { ScriptParams } from "../types"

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
  const [editId, setEditId] = useState<string | null>(null)

  const sourcesCount = p.storySel.length + p.fragSel.length
  const hasSources = p.scriptIds.length > 0

  const generate = () => {
    if (busy) return
    /* без вибраних джерел фрагменти добираються автоматично за параметрами */
    const query = [params.show, params.place, params.period, ...params.steps, params.housing, params.area].join(" ")
    const ids = hasSources ? p.scriptIds : search(query, status).slice(0, 6).map((h) => h.fid)
    setBusy(true)
    setTimeout(() => {
      const sc = a.genScript(promptOf(params), ids, params)
      setBusy(false)
      setParams(EMPTY_PARAMS)
      setOpenId(sc.id)
    }, 900)
  }

  const open = data.scripts.find((s) => s.id === openId) ?? null

  /* ---------- сценарій відкрито ---------- */
  if (open) {
    return (
      <div className="chat-scroll">
        <div className="sc-page">
          {editId === open.id ? (
            <ScriptEditor
              key={open.id}
              script={open}
              onCancel={() => setEditId(null)}
              onSave={(title, body) => {
                a.updateScript(open.id, title, body)
                setEditId(null)
                toast("Сценарій збережено")
              }}
            />
          ) : (
            <>
              <div className="sc-detail-head">
                <IconButton aria-label="До нового сценарію" onClick={() => setOpenId(null)}>
                  <Icon n="back" s={20} />
                </IconButton>
                <h1 className="sc-h1">{open.title}</h1>
                <div className="sc-actions">
                  <IconButton aria-label="Редагувати" onClick={() => setEditId(open.id)}>
                    <Icon n="edit" s={18} />
                  </IconButton>
                  <IconButton
                    aria-label="Копіювати"
                    onClick={() => {
                      navigator.clipboard?.writeText(open.body)
                      toast("Скопійовано")
                    }}
                  >
                    <Icon n="copy" s={18} />
                  </IconButton>
                  <IconButton
                    aria-label="Видалити"
                    onClick={() => {
                      a.deleteScript(open.id)
                      setOpenId(null)
                      toast("Сценарій видалено")
                    }}
                  >
                    <Icon n="trash" s={18} />
                  </IconButton>
                </div>
              </div>
              <ScriptView script={open} onOpenSource={p.onOpenSource} />
            </>
          )}
        </div>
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
        <h1 className="sc-h1">Сценарії</h1>

        <Composer
          context={
            sourcesCount > 0 && (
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
            )
          }
          start={
            <Button className="sc-quiet" onClick={() => setPicker(true)}>
              <Icon n="plus" s={14} />
              Джерела{sourcesCount > 0 ? ` · ${sourcesCount}` : ""}
            </Button>
          }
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

/** Правка сценарію: назва, вступ, заголовки сцен, фінал; цитати свідків не змінюються. */
function ScriptEditor({
  script,
  onSave,
  onCancel,
}: {
  script: { title: string; body: string }
  onSave: (title: string, body: string) => void
  onCancel: () => void
}) {
  const [ps] = useState(() => parseScript(script.body))
  const [title, setTitle] = useState(script.title)
  const [raw, setRaw] = useState(script.body)
  const [intro, setIntro] = useState(ps?.intro ?? "")
  const [outro, setOutro] = useState(ps?.outro ?? "")
  const [scenes, setScenes] = useState(() => (ps?.scenes ?? []).map((x) => ({ ...x, removed: false })))
  const setScene = (i: number, patch: { title?: string; removed?: boolean }) =>
    setScenes((x) => x.map((sc, j) => (j === i ? { ...sc, ...patch } : sc)))
  const save = () =>
    onSave(title.trim() || script.title, ps ? editScript(script.body, { intro, outro, scenes }) : raw)
  return (
    <form
      className="sc-edit"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
      onKeyDown={(e) => e.key === "Escape" && onCancel()}
    >
      <label className="sc-field">
        <span>Назва</span>
        <input className="sc-search" value={title} autoFocus onChange={(e) => setTitle(e.target.value)} />
      </label>
      {!ps && (
        <label className="sc-field">
          <span>Текст сценарію</span>
          <textarea className="sc-search sc-grow" rows={16} value={raw} onChange={(e) => setRaw(e.target.value)} />
        </label>
      )}
      {ps && (
        <>
          {ps.intro && (
            <label className="sc-field">
              <span>Вступ</span>
              <textarea className="sc-search sc-grow" rows={3} value={intro} onChange={(e) => setIntro(e.target.value)} />
            </label>
          )}
          {scenes.map((sc, i) =>
            sc.removed ? null : (
              <div key={i} className="sc-edit-scene">
                <div className="sc-edit-row">
                  <input className="sc-search" aria-label={`Заголовок сцени ${i + 1}`} value={sc.title} onChange={(e) => setScene(i, { title: e.target.value })} />
                  <IconButton aria-label={`Прибрати сцену ${i + 1}`} disabled={scenes.filter((x) => !x.removed).length === 1} onClick={() => setScene(i, { removed: true })}>
                    <Icon n="trash" s={16} />
                  </IconButton>
                </div>
                {sc.quote && (
                  <blockquote className="sc-quote">
                    <b>{sc.speaker}</b>
                    «{sc.quote}»
                  </blockquote>
                )}
              </div>
            ),
          )}
          {ps.outro && (
            <label className="sc-field">
              <span>Фінал</span>
              <textarea className="sc-search sc-grow" rows={3} value={outro} onChange={(e) => setOutro(e.target.value)} />
            </label>
          )}
        </>
      )}
      <div className="sc-edit-bar">
        <Button onClick={onCancel}>Скасувати</Button>
        <Button variant="primary" onClick={save}>
          Зберегти
        </Button>
      </div>
    </form>
  )
}

/** Сценарій у структурованому вигляді: параметри, план, сцени з джерелами та цитатами. */
function ScriptView({
  script,
  onOpenSource,
}: {
  script: { body: string; created: string; sources: string[] }
  onOpenSource?: (mid: string, t: number, e: number) => void
}) {
  const ps = parseScript(script.body)
  const meta = (
    <p className="sc-meta">
      {dt(script.created)} · {script.sources.length} {plural(script.sources.length, "джерело", "джерела", "джерел")}
    </p>
  )
  if (!ps) return <pre className="scriptout">{script.body}</pre>
  return (
    <div className="sc-doc">
      {meta}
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
