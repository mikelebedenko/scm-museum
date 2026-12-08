import { useEffect, useId, useRef, useState } from "react"
import { Icon } from "../ui"

type Props = {
  value: string
  /** Перший пункт («Будь-які») відповідає порожньому значенню. */
  anyLabel: string
  options: string[]
  onChange: (v: string) => void
  "aria-label"?: string
}

/** Випадний список у стилі застосунку (замість системного <select>). */
export function Select({ value, anyLabel, options, onChange, ...rest }: Props) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const id = useId()
  const items = [{ v: "", label: anyLabel }, ...options.map((o) => ({ v: o, label: o }))]
  const cur = items.find((i) => i.v === value) ?? items[0]

  useEffect(() => {
    if (!open) return
    const down = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", down)
    return () => document.removeEventListener("mousedown", down)
  }, [open])

  const move = (d: number) => {
    const i = items.findIndex((x) => x.v === cur.v)
    onChange(items[(i + d + items.length) % items.length].v)
  }

  return (
    <div className="sel" ref={root}>
      <button
        type="button"
        className="sel-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-label={rest["aria-label"]}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false)
          if (e.key === "ArrowDown") { e.preventDefault(); move(1) }
          if (e.key === "ArrowUp") { e.preventDefault(); move(-1) }
        }}
      >
        <span className={cur.v ? undefined : "is-any"}>{cur.label}</span>
        <Icon n="down" s="sm" />
      </button>
      {open && (
        <ul className="sel-list" role="listbox" id={id}>
          {items.map((i) => (
            <li key={i.v || "any"}>
              <button
                type="button"
                role="option"
                aria-selected={i.v === cur.v}
                className={i.v === cur.v ? "on" : undefined}
                onClick={() => {
                  onChange(i.v)
                  setOpen(false)
                }}
              >
                {i.label}
                {i.v === cur.v && <Icon n="check" s="sm" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
