import type { Quote, UserTag } from "./types"
import { mat } from "./data"
import { author, citation, fmt, materialUrl } from "./lib"

type Row = { q: Quote; tags: string[] }

const rows = (quotes: Quote[], tags: UserTag[], assign: Record<string, string[]>): Row[] =>
  quotes.map((q) => ({
    q,
    tags: (assign[mat(q.mid).storyId] ?? []).map((id) => tags.find((t) => t.id === id)?.name).filter((x): x is string => !!x),
  }))

const time = (q: Quote) => {
  const m = mat(q.mid)
  return m.kind === "text" ? "" : q.b > q.a ? `${fmt(q.a)}–${fmt(q.b)}` : fmt(q.a)
}

/** Завантажує файл у браузері. */
export function download(name: string, mime: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }))
  const a = document.createElement("a")
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const cell = (s: string) => `"${s.replace(/"/g, '""')}"`

/** CSV для Excel: BOM, розділювач «;» (українська локаль). */
export function quotesCsv(quotes: Quote[], tags: UserTag[], assign: Record<string, string[]>) {
  const head = ["Цитата", "Респондент", "Дата запису", "Таймкод", "Матеріал", "Посилання", "Теги"]
  const body = rows(quotes, tags, assign).map(({ q, tags: t }) => {
    const m = mat(q.mid)
    return [q.text, author(m), m.recorded, time(q), m.title, materialUrl(m, q.a, q.b), t.join(", ")]
  })
  return "\ufeff" + [head, ...body].map((r) => r.map(cell).join(";")).join("\r\n")
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)

/** Документ для Word: цитати зі довідкою (слова «оригінальне інтерв’ю» — посилання) і тегами. */
export function quotesDoc(quotes: Quote[], tags: UserTag[], assign: Record<string, string[]>) {
  const items = rows(quotes, tags, assign)
    .map(({ q, tags: t }) => {
      const m = mat(q.mid)
      const tagLine = t.length ? `<p style="margin:2pt 0 14pt"><i>Теги: ${t.map(esc).join(", ")}</i></p>` : `<p style="margin:0 0 14pt"></p>`
      return `<p style="margin:0 0 2pt">${citation(m, q.text, q.a, q.b).html}</p>${tagLine}`
    })
    .join("\n")
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>Збірка цитат</title></head><body style="font-family:'Times New Roman',serif;font-size:12pt"><h2>Збірка цитат</h2>\n${items}</body></html>`
}
