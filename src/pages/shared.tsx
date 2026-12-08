import { FilterButton } from "../components/FilterButton"
import { Button } from "../components/Button"
import { Chip } from "../components/Chip"
import { Input } from "../components/Field"
import { MenuItem, MenuList, MenuTitle } from "../components/Menu"
import { useState } from "react"
import { useActions, useMe } from "../store"
import { Icon, Popover } from "../ui"
import { SYSTEM_TAGS, LANG } from "../data"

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

export function TagFilter({
  sel,
  toggle,
}: {
  sel: string[]
  toggle: (t: string) => void
}) {
  const { data } = useMe()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState("")
  return (
    <span className="relative">
      <FilterButton
         active={sel.length > 0}
        onClick={() => setOpen(!open)}>
        <Icon n="tag" s="xs" />
        Теги{sel.length ? ` · ${sel.length}` : ""}
        <Icon n="down" s="xs" />
      </FilterButton>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        className="tagpop wide"
      >
        <Input
          className="pop-in"
          placeholder="Знайти тег…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <MenuList tall>
          {data.tags.filter((t) =>
            t.name.toLowerCase().includes(q.toLowerCase()),
          ).length > 0 && <MenuTitle>Мої</MenuTitle>}
          {data.tags
            .filter((t) => t.name.toLowerCase().includes(q.toLowerCase()))
            .map((t) => (
              <MenuItem
                key={t.id}
                kind="check"
                checked={sel.includes(`my:${t.id}`)}
                onClick={() => toggle(`my:${t.id}`)}
              >
                {t.name}
              </MenuItem>
            ))}
          <MenuTitle>Системні</MenuTitle>
          {SYSTEM_TAGS.filter((t) =>
            t.toLowerCase().includes(q.toLowerCase()),
          ).map((t) => (
            <MenuItem
              key={t}
              kind="check"
              checked={sel.includes(t)}
              onClick={() => toggle(t)}
            >
              {t}
            </MenuItem>
          ))}
        </MenuList>
      </Popover>
    </span>
  )
}

/** FR-20: фільтр за мовою оригінального мовлення (множинний вибір, як у тегів). */
export function LangFilter({
  sel,
  toggle,
}: {
  sel: string[]
  toggle: (l: string) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <span className="relative">
      <FilterButton
         active={sel.length > 0}
        onClick={() => setOpen(!open)}
        aria-expanded={open}>
        <Icon n="globe" s="xs" />
        Мова{sel.length ? ` · ${sel.length}` : ""}
        <Icon n="down" s="xs" />
      </FilterButton>
      <Popover open={open} onClose={() => setOpen(false)} className="tagpop">
        <MenuTitle>Мова оригінального мовлення</MenuTitle>
        <MenuList>
          {Object.entries(LANG).map(([k, v]) => (
            <MenuItem
              key={k}
              kind="check"
              checked={sel.includes(k)}
              onClick={() => toggle(k)}
            >
              {v}
            </MenuItem>
          ))}
        </MenuList>
      </Popover>
    </span>
  )
}
