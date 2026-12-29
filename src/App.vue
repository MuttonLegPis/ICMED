<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import { useAdapter } from './adapters/DataAdapter'
import { mayClose } from './before-close'
import { useSession } from './session'
import type { SessionState } from './types/session'

const SCREENS: Record<SessionState['kind'], string> = {
  setup_required: 'setup',
  locked: 'login',
  unlocked: 'home',
  startup_error: 'startup-error',
}
// An unlocked session may also be on a patient screen.
const UNLOCKED_ROUTES = ['home', 'patient-new', 'patient', 'patient-edit']

const adapter = useAdapter()
const { session, setSession } = useSession()
const route = useRoute()
const router = useRouter()
const screen = computed(() => session.value && SCREENS[session.value.kind])
const shown = computed(() =>
  screen.value === 'home' ? UNLOCKED_ROUTES.includes(String(route.name)) : route.name === screen.value,
)

setSession(null)
watch(screen, (name) => name && router.replace({ name }))

let stop: (() => void) | undefined
onMounted(async () => {
  try {
    stop = await adapter.onSessionChanged(setSession)
    const state = await adapter.getSession()
    // A change pushed while we waited is newer than this answer.
    if (!session.value) setSession(state)
  } catch {
    setSession({ kind: 'startup_error', path: '', code: 'internal' })
  }
})
onUnmounted(() => stop?.())

// One listener for the whole app: a window with a listener nobody answers could never be closed.
let unlisten: (() => void) | undefined
onMounted(async () => {
  try {
    unlisten = await adapter.onCloseRequested(mayClose)
  } catch {
    // Without a listener the window simply closes, and at most the last second is lost.
  }
})
onUnmounted(() => unlisten?.())
</script>

<template>
  <!-- Only when the route has caught up, so no screen shows for the wrong session. -->
  <RouterView v-if="screen && shown" />
</template>
