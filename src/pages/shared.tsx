import { IconButton } from "../components/IconButton"
import { LinkButton } from "../components/LinkButton"
import { Button } from "../components/Button"
import { Chip } from "../components/Chip"
import { Input } from "../components/Field"
import { MenuItem, MenuList, MenuTitle } from "../components/Menu"
import { useState } from "react"
import { useActions, useMe } from "../store"
import { Icon, Popover, toast } from "../ui"
import { SYSTEM_TAGS, LANG, type Material } from "../data"
import { citation } from "../lib"

/** FR-30/33/34: створення, призначення та зняття власних тегів. */
export function TagPicker({
  storyId,
  label = true,
}: {
  storyId: string
  label?: boolean
}) {
  const { data } = useMe()
  const a = useActions()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const assigned = data.assign[storyId] ?? []
  const create = () => {
    const n = name.trim()
    if (!n) return
    const ex = data.tags.find((t) => t.name.toLowerCase() === n.toLowerCase())
    if (ex) {
      if (!assigned.includes(ex.id)) a.toggleAssign(storyId, ex.id)
    } else {
      const id = a.createTag(n)
      a.toggleAssign(storyId, id)
    }
    setName("")
  }
  return (
    <span className="relative">
      <Chip tone="add" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Icon n="tag" s="xs" />
        {label && "Тег"}
        <Icon n="plus" s="xs" />
      </Chip>
      <Popover open={open} onClose={() => setOpen(false)} className="tagpop">
        <MenuTitle>Мої теги</MenuTitle>
        <MenuList>
          {data.tags.length === 0 && (
            <p className="muted sm">Тегів ще немає — створіть перший нижче.</p>
          )}
          {data.tags.map((t) => (
            <MenuItem
              key={t.id}
              kind="check"
              checked={assigned.includes(t.id)}
              onClick={() => a.toggleAssign(storyId, t.id)}
            >
              {t.name}
            </MenuItem>
          ))}
        </MenuList>
        <div className="pop-new">
          <Input
            placeholder="Новий тег…"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && create()}
          />
          <Button variant="primary" size="sm" onClick={create}>
            Додати
          </Button>
        </div>
      </Popover>
    </span>
  )
}

export function UserTagChips({
  storyId,
  removable,
}: {
  storyId: string
  removable?: boolean
}) {
  const { data } = useMe()
  const a = useActions()
  const ids = data.assign[storyId] ?? []
  return (
    <>
      {ids.map((id) => {
        const t = data.tags.find((x) => x.id === id)
        return t ? (
          <Chip tone="mine" key={id}>
            {t.name}
            {removable && (
              <button
                onClick={() => a.toggleAssign(storyId, id)}
                aria-label={`Зняти тег ${t.name}`}
              >
                <Icon n="close" s="xs" />
              </button>
            )}
          </Chip>
        ) : null
      })}
    </>
  )
}

export type LibFilterValue = { tags: string[]; langs: string[] }
export const NO_FILTER: LibFilterValue = { tags: [], langs: [] }

/** FR-20, FR-26: фільтр бібліотеки за тегами (власними й системними) та мовою оригіналу. */
export function LibFilter({
  value,
  onChange,
}: {
  value: LibFilterValue
  onChange: (v: LibFilterValue) => void
}) {
  const { data } = useMe()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  const count = value.tags.length + value.langs.length
  const flip = (list: string[], x: string) =>
    list.includes(x) ? list.filter((y) => y !== x) : [...list, x]
  const found = (name: string) => name.toLowerCase().includes(q.toLowerCase())
  const mine = data.tags.filter((t) => found(t.name))
  const system = SYSTEM_TAGS.filter(found)
  const tag = (key: string, name: string) => (
    <MenuItem
      key={key}
      kind="check"
      checked={value.tags.includes(key)}
      onClick={() => onChange({ ...value, tags: flip(value.tags, key) })}
    >
      {name}
    </MenuItem>
  )
  return (
    <span className="relative">
      <IconButton
        className="lib-filter-btn"
        active={count > 0}
        aria-label={count ? `Фільтри · ${count}` : "Фільтри"}
        title="Фільтри"
        aria-expanded={open}
        /* інакше клік по кнопці спершу закриє меню як «клік повз», а тоді відкриє знову */
        onMouseDown={(e) => e.stopPropagation()}
        onClick={() => setOpen(!open)}
      >
        <Icon n="filter" s="md" />
      </IconButton>
      <Popover open={open} onClose={() => setOpen(false)} className="tagpop wide is-end">
        <Input
          className="pop-in"
          placeholder="Знайти тег…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <MenuList tall>
          {mine.length > 0 && <MenuTitle>Мої теги</MenuTitle>}
          {mine.map((t) => tag(`my:${t.id}`, t.name))}
          <MenuTitle>Мова оригіналу</MenuTitle>
          {Object.entries(LANG).map(([k, v]) => (
            <MenuItem
              key={k}
              kind="check"
              checked={value.langs.includes(k)}
              onClick={() => onChange({ ...value, langs: flip(value.langs, k) })}
            >
              {v}
            </MenuItem>
          ))}
          {system.length > 0 && <MenuTitle>Системні теги</MenuTitle>}
          {system.map((t) => tag(t, t))}
        </MenuList>
        {count > 0 && <LinkButton onClick={() => onChange(NO_FILTER)}>Скинути фільтри</LinkButton>}
      </Popover>
    </span>
  )
}

/** «Цитувати»: копіює цитату разом із довідкою (ім’я, дата запису, таймкод, посилання на оригінал). */
export function CiteButton({ m, text, a, b, className = "" }: { m: Material; text: string; a?: number; b?: number; className?: string }) {
  const copy = async () => {
    try {
      const { plain, html } = citation(m, text, a, b)
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/plain": new Blob([plain], { type: "text/plain" }),
            "text/html": new Blob([html], { type: "text/html" }),
          }),
        ])
      } else {
        await navigator.clipboard.writeText(plain)
      }
      toast("Цитату скопійовано разом із довідкою")
    } catch {
      toast("Не вдалося скопіювати цитату")
    }
  }
  return (
    <span className={`tipw cite-tip ${className}`.trim()} data-tip="Цитувати з довідкою">
      <IconButton size="sm" className="cite" aria-label="Цитувати: копіювати з довідкою" onClick={copy}>
        <Icon n="copy" s="sm" />
      </IconButton>
    </span>
  )
}

/** «До збірки»: додає цитату до збірки дослідника або прибирає її звідти. */
export function QuoteAddButton({ m, text, a, b }: { m: Material; text: string; a: number; b: number }) {
  const { data } = useMe()
  const act = useActions()
  const on = data.quotes.some((q) => q.mid === m.id && q.a === a && q.b === b)
  const label = on ? "Прибрати зі збірки цитат" : "Додати до збірки цитат"
  return (
    <span className="tipw cite-tip" data-tip={label}>
      <IconButton
        size="sm"
        className="cite"
        active={on}
        aria-label={label}
        aria-pressed={on}
        onClick={() => {
          act.toggleQuote({ mid: m.id, a, b, text })
          toast(on ? "Цитату прибрано зі збірки" : "Цитату додано до збірки")
        }}
      >
        <Icon n={on ? "check" : "plus"} s="sm" />
      </IconButton>
    </span>
  )
}
