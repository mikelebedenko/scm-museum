import {
  fragments,
  frag,
  mat,
  fragStart,
  fragEnd,
  fragQuote,
  story,
  type Fragment,
  type Material,
} from "./data"
import type { Hit, ScriptParams } from "./types"

export const uid = () => Math.random().toString(36).slice(2, 10)
export const now = () => new Date().toISOString()
export const pad = (n: number) => String(n).padStart(2, "0")
/** Адреса матеріалу: відкриває його вікно (для відео й аудіо — на потрібному місці, t і e в секундах). */
export const materialUrl = (m: Material, a?: number, b?: number) => {
  const base = `${location.origin}${location.pathname}#/m/${m.id}`
  if (m.kind === "text" || a === undefined) return base
  return `${base}?t=${Math.floor(a)}${b !== undefined && b > a ? `&e=${Math.ceil(b)}` : ""}`
}
const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)

/** Цитата з довідкою: «текст» (ім’я, дата запису, таймкод, оригінальне інтерв’ю). plain — звичайний текст із адресою; html — слова «оригінальне інтерв’ю» стають посиланням. */
/** Ім'я для цитати: для анонімних («Анонімний свідок», «Анонімна авторка») нічого не показуємо. */
export const author = (m: Material) => {
  const n = m.speaker?.trim() ?? ""
  return /^анонім/i.test(n) ? "" : n
}
export const citation = (m: Material, text: string, a?: number, b?: number) => {
  const time = m.kind === "text" || a === undefined ? "" : b === undefined || b === a ? fmt(a) : `${fmt(a)}–${fmt(b)}`
  const head = [author(m), m.recorded && `запис ${m.recorded}`, time].filter(Boolean) as string[]
  const label = m.kind === "text" ? "оригінальний текст" : "оригінальне інтерв’ю"
  const url = materialUrl(m, a, b)
  const quote = text.trim()
  return {
    plain: `«${quote}» (${[...head, `${label}: ${url}`].join(", ")})`,
    html: `«${escapeHtml(quote)}» (${[...head.map(escapeHtml), `<a href="${escapeHtml(url)}">${label}</a>`].join(", ")})`,
  }
}
export const fmt = (s: number) => {
  s = Math.max(0, Math.floor(s))
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    x = s % 60
  return h ? `${h}:${pad(m)}:${pad(x)}` : `${m}:${pad(x)}`
}
export const range = (a: number, b: number) => `${fmt(a)} – ${fmt(b)}`
export const dt = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("uk-UA", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—"
export const dShort = (iso: string) =>
  new Date(iso).toLocaleDateString("uk-UA", { day: "numeric", month: "short" })

const STOP = new Set([
  "знайди",
  "покажи",
  "мені",
  "про",
  "які",
  "яка",
  "який",
  "свідчення",
  "щодо",
  "під",
  "час",
  "людей",
  "людини",
  "були",
  "було",
  "що",
  "як",
  "для",
  "при",
  "коли",
  "розкажи",
])
const SYN: Record<string, string[]> = {
  евакуа: ["виїзд", "коридор", "колон", "кордон", "маршрут", "вивез"],
  укрит: ["підвал", "бомбосх"],
  підва: ["укрит"],
  медич: ["лікар", "лікарн", "поранен", "ліки"],
  лікар: ["медич", "лікарн"],
  світл: ["ліхтар"],
  діти: ["дитин", "мам"],
  дітей: ["дитин", "мам"],
  волон: ["допомог"],
  допом: ["взаємодопомог", "волон"],
  сусід: ["взаємодопомог"],
  взаєм: ["сусід", "незнайом", "допомог"],
  повер: ["відбудов"],
}
const docOf = (f: Fragment) => {
  const m = mat(f.mid)
  const s = story(m.storyId)
  return `${s.title} ${s.summary} ${s.tags.join(" ")} ${f.desc} ${fragQuote(f)} ${f.tags.join(" ")} ${m.title}`.toLowerCase()
}

export function search(query: string, status: Record<string, string>): Hit[] {
  const words = query
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP.has(w))
  if (!words.length) return []
  const raw = fragments
    .filter(
      (f) =>
        status[mat(f.mid).storyId] === "Відкрита" && mat(f.mid).kind !== "text",
    )
    .map((f) => {
      const doc = docOf(f)
      let sc = 0
      for (const w of words) {
        const st = w.slice(0, 5)
        if (doc.includes(st)) sc += 2
        for (const k of Object.keys(SYN))
          if (st.startsWith(k.slice(0, 4)) || k.startsWith(st.slice(0, 4)))
            for (const y of SYN[k]) if (doc.includes(y)) sc += 1
      }
      return { fid: f.id, sc }
    })
    .filter((x) => x.sc > 0)
    .sort((a, b) => b.sc - a.sc)
  const max = raw[0]?.sc ?? 1
  return raw.map((x) => ({
    fid: x.fid,
    score: Math.min(99, 52 + Math.round((x.sc / max) * 44)),
  }))
}

export function makeAnswer(query: string, hits: Hit[], prev?: string) {
  const top = hits.slice(0, 3).map((h) => frag(h.fid))
  const foundStories = Array.from(
    new Set(top.map((f) => story(mat(f.mid).storyId).title)),
  )
  const lead = prev
    ? `З урахуванням попереднього запиту «${prev.slice(0, 60)}»: `
    : ""
  return `${lead}за запитом «${query.slice(0, 80)}» у ${hits.length} знайдених фрагментах свідки описують: ${top.map((f) => f.desc.toLowerCase()).join("; ")}. Найбільш змістовні історії — ${foundStories.join("; ")}. Цитати й часові межі наведено у фрагментах праворуч.`
}

export function makeScript(prompt: string, ids: string[], params?: ScriptParams) {
  const fr = ids.map(frag)
  const total = fr.reduce(
    (s, f) => (mat(f.mid).kind === "text" ? s : s + fragEnd(f) - fragStart(f)),
    0,
  )
  const head = `СЦЕНАРІЙ\nНапрям: ${prompt}\n${total > 0 ? `Хронометраж джерел: ${fmt(total)} · ` : ""}Фрагментів: ${fr.length}\n`
  const GENDER = { any: "", f: "жінки", m: "чоловіки" }
  const age = params?.ageFrom || params?.ageTo ? `${params.ageFrom || "…"}–${params.ageTo || "…"} р.` : ""
  const rows: [string, string | undefined][] = [
    ["Місце", params?.place],
    ["Дата / період", params?.period],
    ["Житлові умови", params?.housing],
    ["Місцевість", params?.area],
    ["Вік спікерів", age],
    ["Стать спікерів", params ? GENDER[params.gender] : ""],
    ["Що показати", params?.show],
  ]
  const lines = rows.filter(([, v]) => v && v.trim()).map(([k, v]) => `${k}: ${v!.trim()}`)
  const steps = (params?.steps ?? []).map((x) => x.trim()).filter(Boolean)
  const paramBlock = lines.length ? `\n[ПАРАМЕТРИ]\n${lines.join("\n")}\n` : ""
  const planBlock = steps.length ? `\n[ПЛАН ДІЙ]\n${steps.map((x, i) => `${i + 1}. ${x}`).join("\n")}\n` : ""
  const intro = `\n[ВСТУП]\nГолос за кадром. ${prompt.replace(/\.$/, "")}. Історії, зібрані в архіві, показують це зсередини — словами людей, які це пережили.\n`
  const body = fr
    .map(
      (f, i) =>
        `\n[СЦЕНА ${i + 1}] ${f.desc}\nНа екрані: ${
          mat(f.mid).kind === "video"
            ? "відеофрагмент"
            : mat(f.mid).kind === "audio"
              ? "аудіофрагмент із титрами"
              : "текстова цитата"
        } — «${mat(f.mid).title}»${
          mat(f.mid).kind === "text"
            ? ""
            : `, ${range(fragStart(f), fragEnd(f))}`
        }.\n${
          fragQuote(f) ? `${mat(f.mid).speaker ? `${mat(f.mid).speaker}: ` : ""}«${fragQuote(f)}»` : ""
        }\n`,
    )
    .join("")
  const outro = `\n[ФІНАЛ]\nГолос за кадром. Разом ці свідчення складають картину, яку неможливо звести до цифр. Джерела: ${Array.from(new Set(fr.map((f) => mat(f.mid).title))).join("; ")}.\n`
  return head + paramBlock + planBlock + intro + body + outro
}

export function download(name: string, mime: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const a = document.createElement("a")
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
type Cell = string | number
export const toCsv = (rows: Cell[][]) =>
  "\ufeff" +
  rows
    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
    .join("\r\n")
export const toExcel = (title: string, rows: Cell[][]) =>
  `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"><title>${title}</title></head><body><table border="1">${rows.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join("")}</tr>`).join("")}</table></body></html>`

export function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

/** Українська множина: 1 / 2–4 / 5+ (і 11–14). */
export const plural = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return one
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
  return many
}

export type ParsedScene = { n: number; title: string; screen: string; speaker: string; quote: string; link: string }
export type ParsedScript = {
  prompt: string
  meta: string
  params: [string, string][]
  plan: string[]
  intro: string
  scenes: ParsedScene[]
  outro: string
}

/** Розбирає текст сценарію (формат makeScript) на структуру для показу; null — якщо формат не впізнано. */
export function parseScript(body: string): ParsedScript | null {
  const parts = body.split(/\n(?=\[[^\]\n]+\])/)
  const head = parts.shift() ?? ""
  const out: ParsedScript = { prompt: "", meta: "", params: [], plan: [], intro: "", scenes: [], outro: "" }
  for (const ln of head.split("\n")) {
    if (ln.startsWith("Напрям:")) out.prompt = ln.slice(7).trim()
    else if (/Фрагментів:/.test(ln)) out.meta = ln.trim()
  }
  for (const part of parts) {
    const m = part.match(/^\[([^\]]+)\]\s*([^\n]*)\n?([\s\S]*)$/)
    if (!m) continue
    const [, tag, rest, text] = m
    const lines = (tag.startsWith("СЦЕНА") ? text : `${rest}\n${text}`).split("\n").map((x) => x.trim()).filter(Boolean)
    if (tag === "ПАРАМЕТРИ") {
      out.params = lines.map((l) => {
        const i = l.indexOf(":")
        return [l.slice(0, i), l.slice(i + 1).trim()] as [string, string]
      })
    } else if (tag === "ПЛАН ДІЙ") out.plan = lines.map((l) => l.replace(/^\d+\.\s*/, ""))
    else if (tag === "ВСТУП") out.intro = lines.join(" ")
    else if (tag === "ФІНАЛ") out.outro = lines.join(" ")
    else if (tag.startsWith("СЦЕНА")) {
      const sc: ParsedScene = { n: Number(tag.replace(/\D/g, "")) || out.scenes.length + 1, title: rest.trim(), screen: "", speaker: "", quote: "", link: "" }
      for (const l of lines) {
        if (l.startsWith("На екрані:")) sc.screen = l.slice(10).trim()
        else if (l.startsWith("Зв’язка:")) sc.link = l.slice(8).trim()
        else {
          const q = l.match(/^([^«]+): «(.*)»$/)
          if (q) {
            sc.speaker = q[1]
            sc.quote = q[2]
          }
        }
      }
      out.scenes.push(sc)
    }
  }
  return out.scenes.length ? out : null
}
