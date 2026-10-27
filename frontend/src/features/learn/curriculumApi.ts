import { apiClient } from '../../lib/apiClient'
import type {
  AlphabetType,
  CurriculumGroup,
  CurriculumItem,
  CurriculumGame,
  CurriculumKind,
  CurriculumLevel,
  KanaGroup,
  KanaItem,
} from './types'

export async function fetchCurriculumGroups(level: CurriculumLevel, kind: CurriculumKind) {
  const response = await apiClient.get<CurriculumGroup[]>(`/api/curriculum/${level}/${kind}/catalog`)
  if (!Array.isArray(response.data)) throw new Error('Curriculum catalog response must be an array')
  return response.data
}

export async function fetchCurriculumItems(
  level: CurriculumLevel,
  kind: CurriculumKind,
  groupId?: string,
) {
  const response = await apiClient.get<CurriculumItem[]>(`/api/curriculum/${level}/${kind}/items`, {
    params: { ...(groupId ? { group_id: groupId } : {}), limit: 2000 },
  })
  if (!Array.isArray(response.data)) throw new Error('Curriculum items response must be an array')
  return response.data
}

export async function fetchKana(alphabetType: AlphabetType) {
  const response = await apiClient.get<KanaGroup[]>('/api/curriculum/alphabet', {
    params: { alphabet_type: alphabetType },
  })
  if (!Array.isArray(response.data)) throw new Error('Alphabet response must be an array')
  if (response.data.some((group) => !group || !Array.isArray(group.items))) {
    throw new Error('Alphabet groups must contain item arrays')
  }
  const items = response.data.flatMap((group) => group.items)
  if (items.some((item) => !item || typeof item.character !== 'string' || typeof item.id !== 'string')) {
    throw new Error('Alphabet items have an invalid shape')
  }
  return items
}

export async function fetchCurriculumGames(level: CurriculumLevel, kind: CurriculumKind, groupId: string) {
  const response = await apiClient.get<CurriculumGame[]>(`/api/curriculum/${level}/${kind}/games`, {
    params: { group_id: groupId },
  })
  if (!Array.isArray(response.data)) throw new Error('Curriculum games response must be an array')
  return response.data
}

export interface ChatLineChoice { jp: string; vi: string; explanation?: string }
export interface ChatLineTurn { target_item_id: string; jp: string; vi: string; correct: ChatLineChoice; choices: ChatLineChoice[]; tip: string }
export interface ChatLineScenario { id: string; level: CurriculumLevel; group_id: string; title: string; turns: ChatLineTurn[]; closing: { speaker: 'Yuki'; jp: string; vi: string } }

const chatLineRequests = new Map<string, Promise<ChatLineScenario>>()

export function fetchChatLineScenario(level: CurriculumLevel, groupId: string) {
  const key = `${level}:${groupId}`
  const pending = chatLineRequests.get(key)
  if (pending) return pending

  const request = apiClient.post<ChatLineScenario>(`/api/curriculum/${level}/grammar/chat-line`, { group_id: groupId })
    .then(({ data }) => {
      if (!data || data.level !== level || data.group_id !== groupId || !Array.isArray(data.turns) || !data.turns.length || data.turns.some((turn) => !turn.target_item_id || !turn.jp || !turn.vi || !turn.correct?.jp || !Array.isArray(turn.choices) || turn.choices.length !== 3)) {
        throw new Error('Chat LINE response has an invalid shape')
      }
      return data
    })
    .finally(() => {
      if (chatLineRequests.get(key) === request) chatLineRequests.delete(key)
    })
  chatLineRequests.set(key, request)
  return request
}
