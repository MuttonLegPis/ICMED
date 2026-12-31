import { onMounted, onUnmounted, ref } from 'vue'

/** True while the search pop-up is asked for. App.vue shows it, only while the session is unlocked. */
export const searchOpen = ref(false)

/** True while a patient form shows "Saving…": no key and no Search then. */
export const saving = ref(false)

// 'reopen' is not a key: search runs it for the case file that is already open.
type Key = 'new' | 'save' | 'print' | 'reopen'
const actions: Partial<Record<Key, () => void>> = {}

/** Registers what the screen does on Ctrl+N, Ctrl+S or Ctrl+P, from mount until unmount. */
export function useShortcut(key: Key, run: () => void) {
  onMounted(() => (actions[key] = run))
  // A new screen can mount before the old one has unmounted.
  onUnmounted(() => {
    if (actions[key] === run) delete actions[key]
  })
}

/** Runs it, if the open screen has one. */
export function runShortcut(key: Key) {
  actions[key]?.()
}
