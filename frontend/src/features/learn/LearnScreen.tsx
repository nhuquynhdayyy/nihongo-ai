import { useEffect, useMemo, useState } from 'react'

import {
  fetchKana,
} from './curriculumApi'
import { useQuery } from '@tanstack/react-query'
import { getProgress } from '../../shared/progressStore'
import { LessonShell } from '../games/LessonShell'
import { FlashcardGame } from '../games/FlashcardGame'
import { fetchCurriculumGames } from './curriculumApi'
import { setProgress } from '../../shared/progressStore'
import { useLesson } from './useLesson'
import { useKanaAudio } from './useKanaAudio'
import { AudioButton } from '../../shared/AudioButton'
import type {
  AlphabetType,
  CurriculumGroup,
  CurriculumItem,
  CurriculumKind,
  CurriculumLevel,
  KanaItem,
} from './types'

const levels: CurriculumLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1']
const levelLabels = ['Nhập môn kana', ...levels]
const kinds: { id: CurriculumKind; label: string }[] = [
  { id: 'vocab', label: 'Từ vựng' },
  { id: 'grammar', label: 'Ngữ pháp' },
]
const scripts: AlphabetType[] = ['Hiragana', 'Katakana']

function sourceLabel(level: CurriculumLevel, kind: CurriculumKind) {
  if (kind === 'grammar') return Number(level.slice(1)) >= 4 ? 'Minna no Nihongo' : 'Ngữ pháp tự soạn'
  return Number(level.slice(1)) >= 4 ? 'Minna no Nihongo' : 'Mimikara Oboeru'
}

function LoadState({ label = 'Đang tải dữ liệu...' }: { label?: string }) {
  return <p className="learn-status" role="status">{label}</p>
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="learn-empty-state" role="alert">
      <p>Chưa tải được dữ liệu giáo trình.</p>
      <button className="learn-action-button bauhaus-focus" type="button" onClick={onRetry}>Thử lại</button>
    </div>
  )
}

function Examples({ examples }: { examples?: CurriculumItem['examples'] }) {
  if (!examples?.length) return null
  return (
    <div className="learn-examples">
      <h4>Ví dụ</h4>
      {examples.map((example, index) => (
        <div className="learn-example" key={`${example.jp ?? 'example'}-${index}`}>
          {example.jp && <p className="learn-japanese">{example.jp}</p>}
          {example.furigana && <p className="learn-furigana">{example.furigana}</p>}
          {example.vi && <p className="learn-translation">{example.vi}</p>}
        </div>
      ))}
    </div>
  )
}

function VocabCard({ item }: { item: CurriculumItem }) {
  return (
    <article className="learn-item-card learn-vocab-card" data-item-id={item.id}>
      <div className="learn-item-heading">
        <div>
          <p className="learn-kicker">{item.lesson}</p>
          <h3 className="learn-japanese learn-word">{item.word}</h3>
          {item.furigana && <p className="learn-furigana">{item.furigana}</p>}
          {item.romaji && <p className="learn-romaji">{item.romaji}</p>}
          {item.furigana && <AudioButton id={item.id} text={item.furigana} kind="vocab" audioUrl={item.audio_url} />}
          <a className="learn-action-button bauhaus-focus mt-2 inline-block" href={`/lookup?q=${encodeURIComponent(item.word)}`}>Tra cứu</a>
        </div>
        <span className="learn-card-stamp" aria-hidden="true">語</span>
      </div>
      {item.meaning_vi && <p className="learn-meaning">{item.meaning_vi}</p>}
      <Examples examples={item.examples} />
      {item.tips && <p className="learn-tip"><strong>Mẹo:</strong> {item.tips}</p>}
    </article>
  )
}

function GrammarCard({ item }: { item: CurriculumItem }) {
  return (
    <article className="learn-item-card learn-grammar-card" data-item-id={item.id}>
      <div className="learn-item-heading">
        <div>
          <p className="learn-kicker">{item.lesson}</p>
          <h3 className="learn-japanese learn-grammar-point">{item.grammar_point}</h3>
        </div>
        <span className="learn-card-stamp" aria-hidden="true">文</span>
      </div>
      {item.meaning_vi && <p className="learn-meaning">{item.meaning_vi}</p>}
      {item.structure && <p className="learn-structure"><strong>Cấu trúc:</strong> <span className="learn-japanese">{item.structure}</span></p>}
      <Examples examples={item.examples} />
      {item.tips && <p className="learn-tip"><strong>Giải thích:</strong> {item.tips}</p>}
    </article>
  )
}

function KanaCard({ item }: { item: KanaItem }) {
  const audio = useKanaAudio(item)
  return <article className="learn-kana-card" key={item.id}>
    <span className="learn-kana-character">{item.character}</span>
    <span className="learn-kana-romaji">{item.romaji}</span>
    {item.subcategory && <span className="learn-kana-subcategory">{item.subcategory}</span>}
    {item.mnemonic_tip && <p>{item.mnemonic_tip}</p>}
    {audio.canPlay && <AudioButton id={item.id} text={item.character} kind="kana" audioUrl={item.audio_url} className="mt-2" />}
  </article>
}

function KanaGrid({ items }: { items: KanaItem[] }) {
  const byCategory = useMemo(() => {
    const grouped = new Map<string, KanaItem[]>()
    for (const item of items) {
      const current = grouped.get(item.category) ?? []
      current.push(item)
      grouped.set(item.category, current)
    }
    return [...grouped.entries()]
  }, [items])

  if (!items.length) return <div className="learn-empty-state">Không có chữ trong nhóm này.</div>
  return (
    <div className="learn-kana-sections">
      {byCategory.map(([category, categoryItems]) => (
        <section className="learn-kana-section" key={category}>
          <div className="learn-section-heading">
            <h2>{category}</h2>
            <span>{categoryItems.length} chữ</span>
          </div>
          <div className="learn-kana-grid">
            {categoryItems.map((item) => (
              <KanaCard item={item} key={item.id} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

export default function LearnScreen() {
  const [level, setLevel] = useState<CurriculumLevel>('N5')
  const [kind, setKind] = useState<CurriculumKind | 'kana'>('kana')
  const [alphabetType, setAlphabetType] = useState<AlphabetType>('Hiragana')
  const [selectedGroupId, setSelectedGroupId] = useState('')
  const [groupSearch, setGroupSearch] = useState('')
  const [flashcardsOpen, setFlashcardsOpen] = useState(false)

  const groupId = selectedGroupId
  const { groups: groupsQuery, items: itemsQuery } = useLesson(level, kind === 'kana' ? 'vocab' : kind, groupId, kind !== 'kana')
  const groups = groupsQuery.data ?? []
  const selectedGroup = groups.find((group) => group.id === selectedGroupId) ?? groups[0]
  useEffect(() => {
    if (kind !== 'kana' && groups.length && !groups.some((group) => group.id === selectedGroupId)) {
      setSelectedGroupId(groups[0].id)
    }
  }, [groups, kind, selectedGroupId])
  const kanaQuery = useQuery({
    queryKey: ['curriculum-alphabet', alphabetType],
    queryFn: () => fetchKana(alphabetType),
    enabled: kind === 'kana',
    retry: 1,
  })
  const gamesQuery = useQuery({
    queryKey: ['curriculum-games', level, kind, selectedGroupId],
    queryFn: () => fetchCurriculumGames(level, kind === 'kana' ? 'vocab' : kind, selectedGroupId),
    enabled: kind !== 'kana' && Boolean(selectedGroupId),
    retry: 1,
  })
  const flashcardsAvailable = gamesQuery.data?.some((game) => game.id === 1 && game.available) ?? false
  const visibleGroups = groups.filter((group) =>
    `${group.title}`.toLocaleLowerCase().includes(groupSearch.toLocaleLowerCase()),
  )
  const completedCount = groups.filter((group) => getProgress<{ passedBoss?: boolean }>(`${level.toLowerCase()}:${kind}:${group.id}`, {}).passedBoss).length

  const chooseKind = (nextKind: CurriculumKind | 'kana') => {
    setKind(nextKind)
    setSelectedGroupId('')
    setGroupSearch('')
  }

  return (
    <div className="learn-page">
      <header className="learn-hero">
        <div>
          <p className="learn-eyebrow">LỘ TRÌNH GIÁO TRÌNH</p>
          <h1>Học từng bước, nhớ lâu hơn</h1>
          <p>Chọn cấp độ, mở bài đang học và xem từ vựng hoặc ngữ pháp theo giáo trình.</p>
        </div>
        <div className="learn-hero-mark" aria-hidden="true">学</div>
      </header>

      <section className="learn-controls" aria-label="Chọn nội dung học">
        <div className="learn-control-group">
          <span className="learn-control-label">Cấp độ</span>
          <div className="learn-choice-row">
            {levelLabels.map((item, index) => (
              <button
                className={`learn-choice bauhaus-focus ${(index === 0 ? kind === 'kana' : level === item) ? 'is-active' : ''}`}
                key={item}
                type="button"
                aria-pressed={index === 0 ? kind === 'kana' : level === item}
                onClick={() => { if (index === 0) chooseKind('kana'); else { setLevel(item as CurriculumLevel); setSelectedGroupId('') } }}
              >{item}</button>
            ))}
          </div>
        </div>
        <div className="learn-control-group">
          <span className="learn-control-label">Nội dung</span>
          <div className="learn-choice-row">
            {kinds.map((item) => (
              <button className={`learn-choice learn-choice-wide bauhaus-focus ${kind === item.id ? 'is-active' : ''}`} key={item.id} type="button" aria-pressed={kind === item.id} onClick={() => chooseKind(item.id)}>{item.label}</button>
            ))}
          </div>
        </div>
        {kind === 'kana' && (
          <div className="learn-control-group">
            <span className="learn-control-label">Bảng chữ</span>
            <div className="learn-choice-row">
              {scripts.map((item) => (
                <button className={`learn-choice learn-choice-wide bauhaus-focus ${alphabetType === item ? 'is-active' : ''}`} key={item} type="button" aria-pressed={alphabetType === item} onClick={() => setAlphabetType(item)}>{item}</button>
              ))}
            </div>
          </div>
        )}
      </section>

      {kind === 'kana' ? (
        <section className="learn-kana-content" aria-label={alphabetType}>
          <div className="learn-content-title">
            <div>
              <p className="learn-eyebrow">BẢNG CHỮ CÁI</p>
              <h2>{alphabetType}</h2>
            </div>
            <span className="learn-source-pill">{kanaQuery.data?.length ?? 0} mục</span>
          </div>
          {kanaQuery.isPending && <LoadState label="Đang tải bảng chữ cái..." />}
          {kanaQuery.isError && <ErrorState onRetry={() => void kanaQuery.refetch()} />}
          {kanaQuery.isSuccess && <KanaGrid items={kanaQuery.data} />}
        </section>
      ) : (
        <div className="learn-journey">
          <section className="learn-catalog" aria-label="Lưới bài học">
            <div className="learn-catalog-heading">
              <div><p className="learn-eyebrow">{sourceLabel(level, kind)}</p><h2>Đang học {level}</h2><p>{completedCount}/{groups.length} hoàn thành</p></div>
              {groupsQuery.data && <span className="learn-count-badge">{groups.length} bài</span>}
            </div>
            <div className="learn-choice-row mb-4">
              {kinds.map((item) => <button className={`learn-choice learn-choice-wide bauhaus-focus ${kind === item.id ? 'is-active' : ''}`} key={item.id} type="button" aria-pressed={kind === item.id} onClick={() => chooseKind(item.id)}>{item.label}</button>)}
            </div>
            {groups.length > 8 && <label className="learn-search-label"><span className="sr-only">Tìm bài hoặc mẫu</span><input value={groupSearch} onChange={(event) => setGroupSearch(event.target.value)} placeholder="Tìm bài / unit / chặng..." /></label>}
            {groupsQuery.isPending && <LoadState label="Đang tải danh sách bài..." />}
            {groupsQuery.isError && <ErrorState onRetry={() => void groupsQuery.refetch()} />}
            {groupsQuery.isSuccess && groups.length === 0 && (
              <div className="learn-empty-state">Chưa có nhóm bài cho lựa chọn này.</div>
            )}
            {groupsQuery.isSuccess && groups.length > 0 && visibleGroups.length === 0 && (
              <div className="learn-empty-state">Không tìm thấy bài phù hợp.</div>
            )}
            {groupsQuery.isSuccess && visibleGroups.length > 0 && (
              <nav className="learn-group-grid">
                {visibleGroups.map((group: CurriculumGroup) => {
                  const selected = (selectedGroup?.id ?? '') === group.id
                  const index = groups.findIndex((candidate) => candidate.id === group.id)
                  const savedStatus = getProgress<{ stars?: number; passedItems?: string[]; passedBoss?: boolean }>(`${level.toLowerCase()}:${kind}:${group.id}`, {})
                  const previousStatus = getProgress<{ passedBoss?: boolean }>(`${level.toLowerCase()}:${kind}:${groups[index - 1]?.id}`, {})
                  const stars = savedStatus.stars ?? 0
                  const previousPassed = index === 0 || Boolean(previousStatus.passedBoss)
                  const locked = index > 0 && !previousPassed && !savedStatus.passedBoss
                  return (
                    <button
                      className={`learn-group-button learn-group-tile bauhaus-focus ${selected ? 'is-active' : ''} ${locked ? 'is-locked' : ''}`}
                      key={group.id}
                      type="button"
                      aria-pressed={selected}
                      disabled={locked}
                      onClick={() => setSelectedGroupId(group.id)}
                    >
                      <span className="learn-group-title">{group.title}</span>
                      <span className="learn-group-count">{group.count}</span>
                      <small>{savedStatus.passedBoss ? `Hoàn thành ${'★'.repeat(stars || 1)}` : locked ? '🔒 Khóa' : 'Đang học'}</small>
                      {kind === 'grammar' && Number(level.slice(1)) <= 3 && <small>{Math.min(group.count, savedStatus.passedItems?.length ?? 0)}/{group.count} mẫu</small>}
                    </button>
                  )
                })}
              </nav>
            )}
          </section>

          <section className="learn-content" aria-live="polite">
            <div className="learn-content-title">
              <div>
                <p className="learn-eyebrow">{level} · {kind === 'vocab' ? 'TỪ VỰNG' : 'NGỮ PHÁP'}</p>
                <h2>{selectedGroup?.title ?? (kind === 'vocab' ? 'Chọn một bài' : 'Chọn một mẫu')}</h2>
              </div>
              <span className="learn-source-pill">{selectedGroup?.count ?? 0} mục</span>
            </div>
            {!selectedGroup && <LessonShell title="Bản đồ trạm học" onFinish={() => undefined}><p>Chọn một bài để xem nội dung và điều hướng.</p></LessonShell>}
            {itemsQuery.isPending && selectedGroup && <LoadState label="Đang tải nội dung bài..." />}
            {itemsQuery.isError && <ErrorState onRetry={() => void itemsQuery.refetch()} />}
            {itemsQuery.isSuccess && itemsQuery.data.length === 0 && (
              <div className="learn-empty-state">Bài này chưa có mục học.</div>
            )}
            {itemsQuery.isSuccess && itemsQuery.data.length > 0 && (
              <>
                <p className="learn-results-count">Đang xem {itemsQuery.data.length} mục trong {selectedGroup?.title}.</p>
                {kind === 'vocab' && (
                  <section className="learn-game-entry" aria-label="Trò chơi từ vựng">
                    <div>
                      <p className="learn-eyebrow">TRẠM TRÒ CHƠI</p>
                      <h3>1 · Flashcard lật thẻ</h3>
                      <p>Ôn từ trong {selectedGroup?.title} bằng cách tự đánh giá mức độ ghi nhớ.</p>
                    </div>
                    {gamesQuery.isPending && <LoadState label="Đang kiểm tra game khả dụng..." />}
                    {gamesQuery.isError && <ErrorState onRetry={() => void gamesQuery.refetch()} />}
                    {gamesQuery.isSuccess && flashcardsAvailable && <button type="button" className="learn-action-button bauhaus-focus" onClick={() => setFlashcardsOpen(!flashcardsOpen)}>{flashcardsOpen ? 'Đóng game' : 'Chơi flashcard'}</button>}
                    {gamesQuery.isSuccess && !flashcardsAvailable && <span className="learn-muted">Game chưa đủ dữ liệu cho bài này.</span>}
                  </section>
                )}
                {flashcardsOpen && kind === 'vocab' && flashcardsAvailable && (
                  <FlashcardGame
                    key={`${level}:${selectedGroup?.id}`}
                    items={itemsQuery.data}
                    onFinish={(result) => setProgress(`${level.toLowerCase()}:vocab:${selectedGroup?.id}`, {
                      flashcardStars: result.stars,
                      flashcardWrongItemIds: result.wrongItemIds,
                      flashcardRememberedItemIds: result.rememberedItemIds,
                    })}
                  />
                )}
                <LessonShell title={selectedGroup?.title ?? 'Bài học'}><p>Các trạm nội dung sẽ xuất hiện tại đây.</p></LessonShell>
                <div className="learn-item-grid">
                  {itemsQuery.data.map((item: CurriculumItem) => kind === 'vocab'
                    ? <VocabCard item={item} key={item.id} />
                    : <GrammarCard item={item} key={item.id} />)}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
