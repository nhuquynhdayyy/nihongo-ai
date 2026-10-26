import { useQuery } from '@tanstack/react-query'
import { fetchCurriculumGroups, fetchCurriculumItems } from './curriculumApi'
import type { CurriculumKind, CurriculumLevel } from './types'

export function useLesson(level: CurriculumLevel, track: CurriculumKind, groupId: string, enabled = true) {
  const groups = useQuery({
    queryKey: ['curriculum', level, track],
    queryFn: () => fetchCurriculumGroups(level, track),
    enabled,
    retry: 1,
  })
  const items = useQuery({
    queryKey: ['curriculum-items', level, track, groupId],
    queryFn: () => fetchCurriculumItems(level, track, groupId),
    enabled: enabled && Boolean(groupId),
    retry: 1,
  })
  return { groups, items }
}
