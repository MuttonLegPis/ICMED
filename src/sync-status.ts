// The one sync status every screen reads. null until the core answers.
import { readonly, shallowRef } from 'vue'
import type { SyncStatus } from './adapters/DataAdapter'

const status = shallowRef<SyncStatus | null>(null)

export function useSyncStatus() {
  return {
    status: readonly(status),
    setStatus: (next: SyncStatus | null) => {
      status.value = next
    },
  }
}
