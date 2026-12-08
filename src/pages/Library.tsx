import { Button } from "../components/Button"
import { Input } from "../components/Field"
import { IconButton } from "../components/IconButton"
import { useState } from "react"
import { useMe, useActions } from "../store"
import { Icon, Modal, Empty, toast } from "../ui"

/** FR-30–32: створення, редагування та видалення власних тегів. */
export function TagsModal({ onClose }: { onClose: () => void }) {
  const { data } = useMe()
  const a = useActions()
  const [name, setName] = useState("")
  const [edit, setEdit] = useState<string | null>(null)
  const [val, setVal] = useState("")
  const [del, setDel] = useState<string | null>(null)
  const uses = (id: string) =>
    Object.values(data.assign).filter((x) => x.includes(id)).length
  const dup = (n: string, except?: string) =>
    data.tags.some(
      (t) => t.id !== except && t.name.toLowerCase() === n.trim().toLowerCase(),
    )
  const add = () => {
    const n = name.trim()
    if (!n) return
    if (dup(n)) {
      toast("Такий тег уже існує")
      return
    }
    a.createTag(n)
    setName("")
  }
  const save = (id: string) => {
    const n = val.trim()
    if (!n) return
    if (dup(n, id)) {
      toast("Такий тег уже існує")
      return
    }
    a.renameTag(id, n)
    setEdit(null)
    toast("Тег оновлено")
  }
  return (
    <Modal title="Мої теги" onClose={onClose}>
      <div className="newtag">
        <Input
          placeholder="Назва нового тегу…"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
        />
        <Button variant="primary" onClick={add} disabled={!name.trim()}>
          <Icon n="plus" s="sm" />
          Створити
        </Button>
      </div>
      {data.tags.length === 0 && (
        <Empty icon="tag" title="Тегів ще немає">
          Створіть тег і призначайте його історіям у результатах.
        </Empty>
      )}
      <div className="tlist">
        {data.tags.map((t) => (
          <div key={t.id} className="trow">
            {edit === t.id ? (
              <div className="tr1">
                <Input
                  autoFocus
                  value={val}
                  onChange={(e) => setVal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") save(t.id)
                    if (e.key === "Escape") setEdit(null)
                  }}
                />
                <Button variant="primary" size="sm" onClick={() => save(t.id)}>
                  Зберегти
                </Button>
                <Button size="sm" onClick={() => setEdit(null)}>
                  Скасувати
                </Button>
              </div>
            ) : (
              <div className="tr1">
                <b>
                  <Icon n="tag" s="sm" />
                  {t.name}
                </b>
                <small>{uses(t.id)} історій</small>
                <IconButton
                  size="sm"
                  aria-label="Перейменувати"
                  onClick={() => {
                    setEdit(t.id)
                    setVal(t.name)
                  }}
                >
                  <Icon n="edit" s="sm" />
                </IconButton>
                <IconButton
                  size="sm"
                  aria-label="Видалити"
                  onClick={() => setDel(t.id)}
                >
                  <Icon n="trash" s="sm" />
                </IconButton>
              </div>
            )}
            {del === t.id && (
              <div className="confirm">
                <span>Видалити тег і зняти його з {uses(t.id)} історій?</span>
                <Button size="sm" onClick={() => setDel(null)}>
                  Ні
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    a.deleteTag(t.id)
                    setDel(null)
                    toast("Тег видалено")
                  }}
                >
                  Видалити
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>
    </Modal>
  )
}
