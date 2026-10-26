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
