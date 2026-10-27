import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import kanaArt from './kanaArt.json'
import { kanaArtCredits } from './kanaArtCredits'

type KanaArtEntry = { type: 'emoji' | 'custom' | 'diagram'; file: string; keyword?: string; alt?: string; mark?: string }
type KanaArtGroup = { type?: 'diagram'; file: string; keyword?: string; alt?: string; mark?: string; id?: string }
type KanaArtSize = number | 'sm' | 'md' | 'lg'

const sizePixels: Record<Exclude<KanaArtSize, number>, number> = { sm: 60, md: 88, lg: 112 }
const pastelClasses = ['kana-art-pastel-peach', 'kana-art-pastel-yellow', 'kana-art-pastel-blue', 'kana-art-pastel-green']
const mapping = kanaArt as {
  base_path?: string
  chars?: Record<string, KanaArtEntry>
  groups?: { by_category?: Record<string, KanaArtGroup>; by_subcategory?: Record<string, KanaArtGroup> }
}

function sizeValue(size: KanaArtSize = 'md') { return typeof size === 'number' ? size : sizePixels[size] }

function baseKana(character: string) {
  return character.normalize('NFD').replace(/[\u3099\u309A]/g, '')
}

export function resolveKanaArt(character: string, category?: string, subcategory?: string) {
  const direct = mapping.chars?.[character]
  if (category === 'Biến âm/Trường âm') return null
  if (direct) return { entry: direct, caption: '' }
  if (category === 'Âm ghép') return null
  const group = (category && mapping.groups?.by_category?.[category]) || (subcategory && mapping.groups?.by_subcategory?.[subcategory])
  if (!group) return null
  const normalizedBase = baseKana(character)
  const smallMark = group.mark && character.length > 1 && group.mark.includes(character.slice(-1)) ? character.slice(-1) : ''
  const base = normalizedBase !== character ? normalizedBase : (smallMark ? character.slice(0, -1) : '')
  const mark = group.mark || (normalizedBase !== character ? character.slice(normalizedBase.length) : smallMark)
  return { entry: { ...group, type: 'diagram' as const }, caption: base && mark ? `${base} + ${mark}` : '' }
}

export function hasKanaArt(character: string, category?: string, subcategory?: string) {
  return Boolean(resolveKanaArt(character, category, subcategory))
}

export function hasEmojiKanaArt(character: string, category?: string, subcategory?: string) {
  return resolveKanaArt(character, category, subcategory)?.entry.type === 'emoji'
}

export function KanaArt({ character, category, subcategory, size = 'md' }: { character: string; category?: string; subcategory?: string; size?: KanaArtSize }) {
  const resolved = useMemo(() => resolveKanaArt(character, category, subcategory), [character, category, subcategory])
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [character, resolved?.entry.file])
  if (!resolved || failed) return null
  const pixels = sizeValue(size)
  const { entry, caption } = resolved
  const src = `${mapping.base_path || '/kana-art/'}${entry.file}`
  const image = <img className="kana-art-image" src={src} alt={entry.alt || `${character} · ${entry.keyword || ''}`} loading="lazy" width={pixels} height={pixels} draggable={false} onError={() => setFailed(true)} />
  if (entry.type === 'emoji') {
    const pastel = pastelClasses[Array.from(character).reduce((sum, part) => sum + part.codePointAt(0)!, 0) % pastelClasses.length]
    return <span className={`kana-art kana-art-emoji ${pastel}`} data-size={size} style={{ '--kana-art-size': `${pixels}px` } as CSSProperties}>{image}</span>
  }
  return <span className="kana-art kana-art-contained" data-size={size} style={{ '--kana-art-size': `${pixels}px` } as CSSProperties}>{image}{caption && <small className="kana-art-caption">{caption}</small>}</span>
}

export function KanaArtCredits() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open])
  return <>
    <button type="button" className="kana-art-credits-link" onClick={() => setOpen(true)}>Nguồn hình &amp; giấy phép</button>
    {open && <div className="kana-art-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) setOpen(false) }}>
      <section className="kana-art-modal" role="dialog" aria-modal="true" aria-labelledby="kana-art-credits-title">
        <div className="kana-art-modal-header"><h2 id="kana-art-credits-title">Nguồn hình &amp; giấy phép</h2><button type="button" className="kana-art-modal-close" aria-label="Đóng" onClick={() => setOpen(false)}>×</button></div>
        {kanaArtCredits.sources.map((source) => <article key={source.name} className="kana-art-credit-entry"><h3>{source.name}</h3><p>{source.description}</p><p>{source.url && <a href={source.url} target="_blank" rel="noreferrer">Mở nguồn</a>} · {source.license}</p></article>)}
        <p><a href="/kana-art/emoji/LICENSE.txt" target="_blank" rel="noreferrer">Xem Apache License 2.0</a></p>
        <button type="button" className="learn-action-button" onClick={() => setOpen(false)}>Đóng</button>
      </section>
    </div>}
  </>
}
