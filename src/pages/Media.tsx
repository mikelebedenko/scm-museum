import { Segmented } from "../components/Segmented"
import { LinkButton } from "../components/LinkButton"
import { Button } from "../components/Button"
import { Chip } from "../components/Chip"
import { IconButton } from "../components/IconButton"
import { SkipIcon } from "../components/SkipIcon"
import { FullscreenIcon } from "../components/FullscreenIcon"
import { useEffect, useRef, useState } from "react"
import { useMe, useStore, useActions } from "../store"
import { Icon, Empty, Popover, toast } from "../ui"
import {
  materials,
  LANG,
  fragments,
  fragStart,
  fragEnd,
  genreOf,
  story,
  storyMedia,
  thumbUrl,
} from "../data"
import { fmt } from "../lib"
import { TagPicker, UserTagChips } from "./shared"

const SPEEDS = [0.5, 1, 1.5, 2]
/** Скільки системних тегів видно до «+N». */
const TAGS_SHOWN = 5

export default function Media({
  id,
  t0 = 0,
  e0 = 0,
  onClose,
  inline = false,
  textOnly = false,
}: {
  id: string
  t0?: number
  e0?: number
  onClose: () => void
  inline?: boolean
  textOnly?: boolean
}) {
  const { state } = useStore()
  const { data } = useMe()
  const a = useActions()
  const m = materials.find((x) => x.id === id)
  const [t, setT] = useState(t0)
  const [play, setPlay] = useState(t0 > 0)
  const [vol, setVol] = useState(0.8)
  const [muted, setMuted] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [sub, setSub] = useState<"off" | "uk" | "en">("uk")
  const [subMenu, setSubMenu] = useState(false)
  const [trLang, setTrLang] = useState<"uk" | "en">("uk")
  const [allTags, setAllTags] = useState(false)
  const cur = useRef<HTMLButtonElement>(null)
  /* панель керування лежить на відео й ховається під час перегляду */
  const player = useRef<HTMLDivElement>(null)
  const idleTimer = useRef<number>(undefined)
  const [idle, setIdle] = useState(false)
  const wake = () => {
    setIdle(false)
    window.clearTimeout(idleTimer.current)
    idleTimer.current = window.setTimeout(() => setIdle(true), 2500)
  }
  useEffect(() => {
    if (play) wake()
    else setIdle(false)
    return () => window.clearTimeout(idleTimer.current)
  }, [play])
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void player.current?.requestFullscreen()
  }
  const dur = m?.duration ?? 1
  /* довга транскрипція згорнута без власної прокрутки; знайдений фрагмент відкриває її одразу */
  const trans = useRef<HTMLDivElement>(null)
  const [trOpen, setTrOpen] = useState(e0 > t0)
  const [trLong, setTrLong] = useState(false)
  useEffect(() => {
    const el = trans.current
    if (!el) return
    const measure = () => {
      if (!el.classList.contains("is-open")) setTrLong(el.scrollHeight > el.clientHeight + 1)
      else setTrLong(true)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [id, trLang, trOpen])

  useEffect(() => {
    setT(t0)
    setPlay(t0 > 0)
  }, [id, t0])
  useEffect(() => {
    if (!play) return
    const id = setInterval(
      () =>
        setT((x) => {
          if (x + speed >= dur) {
            setPlay(false)
            return dur
          }
          return x + speed
        }),
      1000,
    )
    return () => clearInterval(id)
  }, [play, speed, dur])
  const idx = m ? m.segments.findIndex((s) => t >= s.s && t < s.e) : -1
  useEffect(() => {
    // прокручуємо лише список транскрипції, а не всю панель
    const el = cur.current
    const box = el?.parentElement
    if (play && el && box)
      box.scrollTo({
        top: el.offsetTop - box.clientHeight / 3,
        behavior: "smooth",
      })
  }, [idx, play])

  if (!m)
    return (
      <div className="mpanel">
        <Empty icon="alert" title="Матеріал не знайдено">
          <LinkButton onClick={onClose}>
            Закрити
          </LinkButton>
        </Empty>
      </div>
    )
  // BR-03: прямі посилання на матеріали з неВідкритих історій блокуються
  if (state.settings.storyStatus[m.storyId] !== "Відкрита")
    return (
      <div className="mpanel">
        <div className="denied">
          <Icon n="lock" s={28} />
          <h2>Доступ до матеріалу закрито</h2>
          <p>
            Історію «{m.story}» на публічному порталі більше не позначено як
            «Відкрита». Матеріали недоступні в результатах, чатах, вибраному та
            за прямими посиланнями.
          </p>
          <Button onClick={onClose}>Закрити</Button>
        </div>
      </div>
    )
  const fav = data.favs.includes(m.storyId)
  const textual = textOnly || m.kind === "text"
  const eyebrow =
    textual && m.kind !== "text"
      ? "Інтерв'ю або сторонній матеріал"
      : storyMedia(m.storyId).length > 1
        ? m.title
        : null
  const seg = idx >= 0 ? m.segments[idx] : null
  const frs = fragments.filter((f) => f.mid === m.id)
  /* жанр уже показано міткою над тегами */
  const genre = m.kind === "text" ? genreOf(story(m.storyId).tags)?.toLowerCase() : undefined
  const sysTags = m.tags.filter((x) => x.toLowerCase() !== genre)

  return (
    <div className={`mpanel ${inline ? "inline" : ""}`}>
      <div className="media">
        {!inline && (
          <div className="mcrumb">
            <button className="backbtn" onClick={onClose}>
              <Icon n="back" s={16} />
              <span>Назад</span>
            </button>
            <div className="mstory">
              <small>Історія</small>
              <b>{m.story}</b>
            </div>
          </div>
        )}
        <div className="mgrid">
          <section className="mleft">
            {!textual && (
              <>
            <div
              ref={player}
              className={`player ${m.kind} ${play ? "playing" : ""} ${play && idle && !subMenu ? "is-idle" : ""}`}
              onPointerMove={wake}
              onPointerDown={wake}
              onPointerLeave={() => play && setIdle(true)}
            >
            <div
              className={`stage ${m.kind} ${play ? "playing" : ""}`}
              onClick={() => setPlay(!play)}
            >
              <img
                className="poster"
                src={thumbUrl(m.id, 960, 540)}
                alt=""
                onError={(e) => {
                  e.currentTarget.style.visibility = "hidden"
                }}
              />
              {m.kind === "audio" ? (
                <div className="eq">
                  {Array.from({ length: 46 }).map((_, i) => (
                    <i
                      key={i}
                      style={{
                        height: `${14 + ((i * 37) % 70)}%`,
                        animationDelay: `${(i % 9) * 0.07}s`,
                      }}
                    />
                  ))}
                </div>
              ) : (
                <div className="vid">
                  <Icon n="video" s={54} />
                </div>
              )}
              <div className="tcbig">
                {fmt(t)}
                <small> / {fmt(dur)}</small>
              </div>
              {!play && (
                <button className="bigplay" aria-label="Відтворити">
                  <Icon n="play" s={26} fill />
                </button>
              )}
              {sub !== "off" && seg && (
                <div className="cue">{sub === "uk" ? seg.uk : seg.en}</div>
              )}
            </div>
            <div className="pbar">
              <div
                className="scrub"
                role="slider"
                tabIndex={0}
                aria-label="Позиція відтворення"
                aria-valuemin={0}
                aria-valuemax={dur}
                aria-valuenow={Math.round(t)}
                aria-valuetext={`${fmt(t)} з ${fmt(dur)}`}
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect()
                  setT(
                    Math.min(
                      dur,
                      Math.max(0, ((e.clientX - r.left) / r.width) * dur),
                    ),
                  )
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight") setT(Math.min(dur, t + 5))
                  if (e.key === "ArrowLeft") setT(Math.max(0, t - 5))
                }}
              >
                <div className="rail">
                  {frs.map((f) => (
                    <i
                      key={f.id}
                      className="mk"
                      title={f.desc}
                      style={{
                        left: `${(fragStart(f) / dur) * 100}%`,
                        width: `${((fragEnd(f) - fragStart(f)) / dur) * 100}%`,
                      }}
                    />
                  ))}
                  {e0 > t0 && (
                    <i
                      className="hit"
                      style={{
                        left: `${(t0 / dur) * 100}%`,
                        width: `${((e0 - t0) / dur) * 100}%`,
                      }}
                    />
                  )}
                  <i
                    className="fill"
                    style={{ width: `${(t / dur) * 100}%` }}
                  />
                </div>
                <i className="knob" style={{ left: `${(t / dur) * 100}%` }} />
              </div>
              <div className="prow">
                <div className="pl-grp">
                  <button
                    className="pp"
                    onClick={() => setPlay(!play)}
                    aria-label={play ? "Пауза" : "Відтворити"}
                    title={play ? "Пауза" : "Відтворити"}
                  >
                    <Icon n={play ? "pause" : "play"} s={18} fill />
                  </button>
                  <button
                    className="skip"
                    onClick={() => setT(Math.max(0, t - 10))}
                    aria-label="Назад на 10 секунд"
                    title="Назад на 10 секунд"
                  >
                    <SkipIcon />
                  </button>
                  <button
                    className="skip"
                    onClick={() => setT(Math.min(dur, t + 10))}
                    aria-label="Вперед на 10 секунд"
                    title="Вперед на 10 секунд"
                  >
                    <SkipIcon forward />
                  </button>
                  <span className="volwrap">
                  <IconButton
                    onClick={() => setMuted(!muted)}
                    aria-label={muted ? "Увімкнути звук" : "Вимкнути звук"}
                    title="Звук"
                  >
                    <Icon n={muted || vol === 0 ? "mute" : "volume"} s={18} />
                  </IconButton>
                  <input
                    className="vol"
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={muted ? 0 : vol}
                    style={
                      {
                        "--v": `${(muted ? 0 : vol) * 100}%`,
                      } as React.CSSProperties
                    }
                    onChange={(e) => {
                      setVol(+e.target.value)
                      setMuted(false)
                    }}
                    aria-label="Гучність"
                  />
                  </span>
                  <span className="ptime">
                    <b>{fmt(t)}</b> / {fmt(dur)}
                  </span>
                </div>
                <div className="pr-grp">
                  <button
                    className="pill"
                    onClick={() =>
                      setSpeed(
                        SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length],
                      )
                    }
                    aria-label={`Швидкість ${speed}×, натисніть щоб змінити`}
                    title="Швидкість відтворення"
                  >
                    {speed}×
                  </button>
                  <span className="relative">
                    <button
                      className={`pill ${sub !== "off" ? "on" : ""}`}
                      onClick={() => setSubMenu(!subMenu)}
                      aria-expanded={subMenu}
                      title="Субтитри"
                    >
                      <Icon n="sub" s={15} />
                      {sub === "off"
                        ? "Субтитри"
                        : sub === "uk"
                          ? "Укр"
                          : "Eng"}
                      <Icon n="down" s={12} />
                    </button>
                    <Popover
                      open={subMenu}
                      onClose={() => setSubMenu(false)}
                      className="submenu"
                    >
                      <div className="pop-t">Субтитри</div>
                      <div className="pop-list" role="radiogroup" aria-label="Субтитри">
                        {([
                          ["off", "Вимкнені"],
                          ["uk", "Українська"],
                          ["en", "English"],
                        ] as const).map(([k, v]) => (
                          <button
                            key={k}
                            role="radio"
                            aria-checked={sub === k}
                            className={sub === k ? "on" : ""}
                            onClick={() => {
                              setSub(k)
                              setSubMenu(false)
                            }}
                          >
                            <span className="radio" />
                            {v}
                          </button>
                        ))}
                      </div>
                    </Popover>
                  </span>
                  {m.kind === "video" && document.fullscreenEnabled && (
                    <IconButton onClick={toggleFullscreen} aria-label="На весь екран" title="На весь екран">
                      <FullscreenIcon />
                    </IconButton>
                  )}
                </div>
              </div>
            </div>
            </div>
              {e0 > t0 && (
                <button
                  className="hitchip"
                  onClick={() => {
                    setT(t0)
                    setPlay(true)
                  }}
                >
                  <i />
                  Знайдений фрагмент {fmt(t0)} – {fmt(e0)}
                  <span>До початку</span>
                </button>
              )}
              </>
            )}
            <div className={`mtitle ${textual ? "is-text" : ""}`}>
              <div>
                {inline && eyebrow && <div className="meyebrow">{eyebrow}</div>}
                <div className="mtitle-row">
                  <h1>{inline ? m.story : m.title}</h1>
                  <IconButton
                    className="fav"
                    active={fav}
                    aria-label={fav ? "Видалити з вибраного" : "Додати до вибраного"}
                    title={fav ? "Видалити з вибраного" : "Додати до вибраного"}
                    onClick={() => {
                      a.toggleFav(m.storyId)
                      toast(fav ? "Історію видалено з вибраного" : "Історію додано до вибраного")
                    }}
                  >
                    <Icon n="star" s={20} fill={fav} />
                  </IconButton>
                </div>
                <p>
                  {m.kind === "text" && genreOf(story(m.storyId).tags) ? (
                    <span className="lib-genre">{genreOf(story(m.storyId).tags)}</span>
                  ) : (
                    <span className={`kind ${textual ? "text" : m.kind}`}>
                      <Icon n={textual ? "file" : (m.kind as "video" | "audio")} s={12} />
                      {textual ? "Текст" : m.kind === "video" ? "Відео" : "Аудіо"}
                    </span>
                  )}
                  {m.speaker} · {m.recorded}
                  {!textual && m.duration > 0 && ` · ${fmt(m.duration)}`}
                  {m.kind === "text" && m.readMin ? ` · ${m.readMin} хв читання` : ""}
                  {` · ${LANG[m.lang]}`}
                </p>
                <p className="msum">{story(m.storyId).summary}</p>
                <div className="chips mtags">
                  {(allTags ? sysTags : sysTags.slice(0, TAGS_SHOWN)).map((x) => (
                    <Chip key={x}>{x}</Chip>
                  ))}
                  {!allTags && sysTags.length > TAGS_SHOWN && (
                    <button type="button" className="chip mtags-more" onClick={() => setAllTags(true)}>
                      +{sysTags.length - TAGS_SHOWN}
                    </button>
                  )}
                </div>
                <div className="chips mtags is-mine">
                  <UserTagChips storyId={m.storyId} removable />
                  <TagPicker storyId={m.storyId} />
                </div>
              </div>
            </div>
          </section>
          <section className={`mright ${textual ? "is-text" : ""}`}>
            <div className="tr-head">
              {!textual && <h4>Транскрипція</h4>}
              <Segmented
                className="lib-seg tr-lang"
                aria-label="Мова тексту"
                value={trLang}
                onChange={setTrLang}
                options={[
                  { value: "uk", label: "Укр" },
                  { value: "en", label: "Eng" },
                ]}
              />
            </div>
              <div
                ref={trans}
                className={`trans ${trOpen ? "is-open" : trLong ? "is-clipped" : ""}`}
                lang={trLang}
              >
                {m.segments.map((s, i) => (
                  <button
                    key={i}
                    ref={i === idx ? cur : undefined}
                    className={`tl ${textual ? "no-time" : ""} ${i === idx && !textual ? "cur" : ""} ${
                      s.s >= t0 && e0 > t0 && s.e <= e0 ? "hit" : ""
                    }`}
                    onClick={() => {
                      setT(s.s)
                      setPlay(true)
                    }}
                  >
                    {!textual && <time>{fmt(s.s)}</time>}
                    <span>{s[trLang]}</span>
                  </button>
                ))}
              </div>
              {!textual && trLong && (
                <button
                  type="button"
                  className="tr-more"
                  aria-expanded={trOpen}
                  onClick={(e) => {
                    const box = e.currentTarget.parentElement
                    setTrOpen(!trOpen)
                    if (trOpen) requestAnimationFrame(() => box?.scrollIntoView({ block: "nearest" }))
                  }}
                >
                  {trOpen ? "Згорнути" : "Показати повністю"}
                  <Icon n="down" s={14} />
                </button>
              )}
          </section>
        </div>
      </div>
    </div>
  )
}
