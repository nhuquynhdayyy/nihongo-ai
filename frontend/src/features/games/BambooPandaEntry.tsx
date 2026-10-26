import { useMemo, useState } from 'react'
import type { CurriculumItem } from '../learn/types'
import { getProgress, setProgress, useLearnedWords } from '../../shared/progressStore'
import { distinctBambooItems } from './BambooPandaLogic'
import { BambooPandaGame } from './BambooPandaGame'

type Scope = 'all' | 'unlearned' | 'learned' | 'selected'
export function ScopePicker({ scope, onChange, selectedCount, onSelect }: { scope: Scope; onChange: (value: Scope) => void; selectedCount: number; onSelect: () => void }) {
  return <fieldset className="bamboo-scope"><legend>Phạm vi chơi</legend><div>
    {([['all', 'Tất cả'], ['unlearned', 'Chưa thuộc'], ['learned', 'Đã thuộc'], ['selected', `Đã chọn${selectedCount ? ` (${selectedCount})` : ''}`]] as const).map(([value, label]) => <button type="button" key={value} aria-pressed={scope === value} onClick={() => { onChange(value); if (value === 'selected') onSelect() }}>{label}</button>)}
  </div></fieldset>
}

export function BambooPandaEntry({ items, level, groupId, onFinish }: { items: CurriculumItem[]; level: string; groupId: string; onFinish: (result: { stars: number; score: number; wrongItemIds: string[] }) => void }) {
  const learned = useLearnedWords(level, groupId, items.length)
  const progressKey = `${level.toLowerCase()}:vocab:${groupId}`
  const [bestQuestionCount, setBestQuestionCount] = useState(() => getProgress<Record<string, unknown>>(progressKey, {}).bambooPandaBestQuestionCount as number ?? 0)
  const [scope, setScope] = useState<Scope>('all')
  const [selected, setSelected] = useState<string[]>([])
  const [started, setStarted] = useState(false)
  const eligible = useMemo(() => distinctBambooItems(items.filter((item) => item.word && item.furigana && item.meaning_vi)), [items])
  const scoped = eligible.filter((item) => scope === 'all' || (scope === 'learned' ? learned.isLearned(item.id) : scope === 'unlearned' ? !learned.isLearned(item.id) : selected.includes(item.id)))
  if (started && scoped.length >= 4) return <BambooPandaGame key={`${level}-${groupId}-${scope}`} items={scoped} bestQuestionCount={bestQuestionCount} onFinish={(result) => {
    const record = Math.max(bestQuestionCount, result.questionCount)
    setBestQuestionCount(record)
    const previous = getProgress<Record<string, unknown>>(progressKey, {})
    setProgress(progressKey, { ...previous, bambooPandaBestQuestionCount: record })
    onFinish(result)
  }} />
  return <section className="bamboo-entry"><ScopePicker scope={scope} onChange={(value) => { setScope(value); setStarted(false) }} selectedCount={selected.length} onSelect={() => setStarted(false)} />
    {scope === 'selected' && <div className="bamboo-select-list">{eligible.map((item) => <label key={item.id}><input type="checkbox" checked={selected.includes(item.id)} onChange={() => setSelected((ids) => ids.includes(item.id) ? ids.filter((id) => id !== item.id) : [...ids, item.id])} /> {item.word} · {item.meaning_vi}</label>)}</div>}
    {scoped.length < 4 ? <p role="status">Phạm vi này cần ít nhất 4 mục phân biệt (đã loại từ đồng tự) để chơi. Hãy chọn phạm vi khác.</p> : <button className="learn-action-button bauhaus-focus" type="button" onClick={() => setStarted(true)}>Bắt đầu · {scoped.length} từ</button>}
  </section>
}
