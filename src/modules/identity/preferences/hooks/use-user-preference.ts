import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query'
import { CACHE_TIME } from '~/shared/lib/query-client'
import { userQueryKeys } from '~/shared/lib/query-keys'
import { getUserPreferenceFn, updateUserPreferenceFn } from '../server-fns/user-preference.fn'
import type { UpdateUserPreferenceInput, UserPreferenceDto } from '../services/user-preference.service'

export type { SidebarPreferenceItem, UpdateUserPreferenceInput, UserNotificationType, UserPreferenceDto, UserPreferenceLanguage } from '../services/user-preference.service'

export function useUserPreferenceQuery(): UseQueryResult<UserPreferenceDto> {
  return useQuery({
    queryKey: userQueryKeys.preferences,
    queryFn: () => getUserPreferenceFn(),
    staleTime: CACHE_TIME.SHORT,
  })
}

export function useUpdateUserPreference(): UseMutationResult<
  UserPreferenceDto,
  Error,
  UpdateUserPreferenceInput
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: UpdateUserPreferenceInput) => updateUserPreferenceFn({ data }),
    onSuccess: (updated) => {
      queryClient.setQueryData(userQueryKeys.preferences, updated)
      void queryClient.invalidateQueries({ queryKey: userQueryKeys.preferences })
    },
  })
}
