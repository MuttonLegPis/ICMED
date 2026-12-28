// The one session state every screen reads. null until getSession answers.
import { readonly, shallowRef } from 'vue'
import type { SessionState } from './types/session'

const session = shallowRef<SessionState | null>(null)

export function useSession() {
  return {
    session: readonly(session),
    setSession: (state: SessionState | null) => {
      session.value = state
    },
  }
}
