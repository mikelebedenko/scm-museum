import { Composer } from "@scm/platform/components/Composer"
import { useState } from "react"
import { Button } from "../components/Button"
import { Segmented } from "../components/Segmented"
import { Checkbox } from "../components/Checkbox"
import { IconButton } from "../components/IconButton"
import { Icon, Modal, Empty, toast } from "../ui"
import { useActions, useMe, useStore } from "../store"
import {
  stories,
  story,
  storyMedia,
  frag,
  mat,
  fragStart,
  fragEnd,
} from "../data"
import { fmt, dt, plural } from "../lib"
import type { ScriptParams } from "../types"

const EMPTY_PARAMS: ScriptParams = {
  place: "",
  period: "",
  show: "",
  steps: "",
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
  onOpenId: (id: string | null) => void
}

/** Сторінка «Сценарії»: поле запиту з джерелами та історія згенерованих сценаріїв. */
export function ScriptsPage(p: Props) {
  const { data } = useMe()
  const a = useActions()
  const { state } = useStore()
  const status = state.settings.storyStatus
  const [prompt, setPrompt] = useState("")
  const [busy, setBusy] = useState(false)
  const [picker, setPicker] = useState(false)
  const [q, setQ] = useState("")
  const openId = p.openId
  const setOpenId = p.onOpenId
  const [params, setParams] = useState<ScriptParams>(EMPTY_PARAMS)
  const [paramsOpen, setParamsOpen] = useState(false)
  const setP = <K extends keyof ScriptParams>(k: K, v: ScriptParams[K]) => setParams((x) => ({ ...x, [k]: v }))
  const filled = Object.entries(params).filter(([k, v]) => (k === "gender" ? v !== "any" : v.trim() !== "")).length
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState("")

  const sourcesCount = p.storySel.length + p.fragSel.length
  const hasSources = p.scriptIds.length > 0

  const generate = () => {
    if (!hasSources || busy) return
    setBusy(true)
    setTimeout(() => {
      const sc = a.genScript(prompt.trim() || DEFAULT_PROMPT, p.scriptIds, params)
      setBusy(false)
      setPrompt("")
      setParams(EMPTY_PARAMS)
      setOpenId(sc.id)
    }, 900)
  }

  const open = data.scripts.find((s) => s.id === openId) ?? null

  /* ---------- сценарій відкрито ---------- */
  if (open) {
    const startEdit = () => {
      setVal(open.title)
      setEditing(true)
    }
    const saveEdit = () => {
      const n = val.trim()
      setEditing(false)
      if (n && n !== open.title) {
        a.renameScript(open.id, n)
        toast("Сценарій перейменовано")
      }
    }
    return (
      <div className="chat-scroll">
        <div className="sc-page">
          <div className="sc-detail-head">
            <IconButton aria-label="До списку сценаріїв" onClick={() => { setOpenId(null); setEditing(false) }}>
              <Icon n="back" s={20} />
            </IconButton>
            {editing ? (
              <input
                className="scr-name sc-name"
                value={val}
                autoFocus
                aria-label="Назва сценарію"
                onChange={(e) => setVal(e.target.value)}
                onFocus={(e) => e.currentTarget.select()}
                onBlur={saveEdit}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur()
                  if (e.key === "Escape") setEditing(false)
                }}
              />
            ) : (
              <h1 className="sc-h1">{open.title}</h1>
            )}
            <div className="sc-actions">
              <IconButton
                aria-label="Перейменувати"
                onMouseDown={(e) => e.preventDefault()}
                onClick={startEdit}
              >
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
          <p className="sc-meta">
            {dt(open.created)} · {open.sources.length}{" "}
            {plural(open.sources.length, "джерело", "джерела", "джерел")} · Запит: {open.prompt}
          </p>
          <pre className="scriptout">
            {open.body.split("\n").map((ln, i, a) => {
              const q = /^(?!На екрані)[^«\[]+: «.*»$/.test(ln)
              return (
                <span key={i} className={q ? "script-quote" : undefined}>
                  {ln}
                  {!q && i < a.length - 1 ? "\n" : ""}
                </span>
              )
            })}
          </pre>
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
            <Button size="sm" onClick={() => setPicker(true)}>
              <Icon n="plus" s={14} />
              Джерела{sourcesCount > 0 ? ` · ${sourcesCount}` : ""}
            </Button>
          }
          action={
            <Button
              variant="primary"
              disabled={!hasSources || !p.canScript || busy}
              onClick={generate}
            >
              <Icon n="spark" s={14} />
              {busy ? "Генерація…" : "Згенерувати"}
            </Button>
          }
        >
          <textarea
            rows={3}
            value={prompt}
            placeholder="Опишіть сценарій: тема, акценти й тон"
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) generate()
            }}
          />
        </Composer>

        <section className="sc-params">
          <button
            type="button"
            className="sc-params-toggle"
            aria-expanded={paramsOpen}
            onClick={() => setParamsOpen((o) => !o)}
          >
            <Icon n="down" s={14} />
            Параметри сценарію{filled > 0 ? ` · ${filled}` : ""}
          </button>
          {paramsOpen && (
            <div className="sc-params-grid">
              <label className="sc-field">
                <span>Місце</span>
                <input className="sc-search" value={params.place} placeholder="Напр., Лисичанськ" onChange={(e) => setP("place", e.target.value)} />
              </label>
              <label className="sc-field">
                <span>Дата або період</span>
                <input className="sc-search" value={params.period} placeholder="Напр., зима 2022–2023" onChange={(e) => setP("period", e.target.value)} />
              </label>
              <label className="sc-field is-wide">
                <span>Що показати</span>
                <textarea className="sc-search" rows={2} value={params.show} placeholder="Теми, акценти, настрій" onChange={(e) => setP("show", e.target.value)} />
              </label>
              <label className="sc-field is-wide">
                <span>Послідовність дій</span>
                <textarea className="sc-search" rows={3} value={params.steps} placeholder={"Один крок в рядок, у порядку для статті:\nпочаток обстрілів\nжиття в укритті\nевакуація"} onChange={(e) => setP("steps", e.target.value)} />
              </label>
              <label className="sc-field">
                <span>Житлові умови</span>
                <select className="sc-search" value={params.housing} onChange={(e) => setP("housing", e.target.value)}>
                  <option value="">Будь-які</option>
                  {HOUSING.map((h) => <option key={h}>{h}</option>)}
                </select>
              </label>
              <label className="sc-field">
                <span>Місцевість</span>
                <select className="sc-search" value={params.area} onChange={(e) => setP("area", e.target.value)}>
                  <option value="">Будь-яка</option>
                  {AREAS.map((h) => <option key={h}>{h}</option>)}
                </select>
              </label>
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
        </section>

        {!p.canScript && (
          <p className="locknote">
            <Icon n="lock" s={13} /> Генерація сценаріїв — з Розширеною роллю
          </p>
        )}

        <h2 className="sc-sub">Згенеровані сценарії</h2>
        {data.scripts.length === 0 ? (
          <Empty icon="file" title="Згенерованих сценаріїв ще немає">
            Додайте джерела, опишіть задум і натисніть «Згенерувати».
          </Empty>
        ) : (
          <ul className="sc-list">
            {data.scripts.map((sc) => (
              <li key={sc.id}>
                <button className="sc-row" onClick={() => setOpenId(sc.id)}>
                  <span className="sc-row-title">{sc.title}</span>
                  <span className="sc-row-date">{dt(sc.created)}</span>
                </button>
              </li>
            ))}
          </ul>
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
