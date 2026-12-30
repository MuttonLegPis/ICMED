<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import { useAdapter, type SyncStatus } from './adapters/DataAdapter'
import { mayClose } from './before-close'
import AppButton from './components/AppButton.vue'
import AppDialog from './components/AppDialog.vue'
import { notSentTitle, sendingTitle } from './messages'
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

// How long a send may take before the question says that the changes are not sent.
const SEND_WAIT = 5000

// The question about unsent changes, while the window waits to close.
const title = ref('')
const answer = ref<(close: boolean) => void>()
let pending: Promise<boolean> | undefined

// One promise answers every press on X until the window may close or the doctor keeps it open.
const requestClose = () => (pending ??= askToClose().finally(() => (pending = undefined)))

async function askToClose() {
  // First the note being written, so that it is counted and sent too.
  if (!(await mayClose())) return false
  // A locked app cannot send; its records go out after the next login.
  if (session.value?.kind !== 'unlocked') return true
  const password = session.value.notice === null
  let status: SyncStatus
  try {
    status = await adapter.getSyncStatus()
  } catch {
    // The records are safe on this PC, and a window that cannot be closed is worse.
    return true
  }
  if (!status.unsent) return true

  return new Promise<boolean>((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const reply = (close: boolean) => {
      clearTimeout(timer)
      answer.value = undefined
      resolve(close)
    }
    // Nothing left closes the window; anything left is asked about. A late result changes nothing.
    const settle = (unsent: number) => {
      if (answer.value !== reply) return
      if (unsent) title.value = notSentTitle(unsent)
      else reply(true)
    }
    const recount = async () => {
      clearTimeout(timer)
      let { unsent } = status
      try {
        unsent = (await adapter.getSyncStatus()).unsent
      } catch {
        // The old count will do.
      }
      settle(unsent)
    }
    answer.value = reply
    title.value = password && status.state !== 'offline' ? sendingTitle(status.unsent) : notSentTitle(status.unsent)
    if (!password) return
    timer = setTimeout(recount, SEND_WAIT)
    // Also when the state says offline: it can be half a minute old.
    adapter.syncNow().then((after) => {
      clearTimeout(timer)
      settle(after.unsent)
    }, recount)
  })
}

// One listener for the whole app: a window with a listener nobody answers could never be closed.
let unlisten: (() => void) | undefined
onMounted(async () => {
  try {
    unlisten = await adapter.onCloseRequested(requestClose)
  } catch {
    // Without a listener the window simply closes, and at most the last second is lost.
  }
})
onUnmounted(() => unlisten?.())
</script>

<template>
  <!-- Only when the route has caught up, so no screen shows for the wrong session. -->
  <RouterView v-if="screen && shown" />
  <!-- After the screen, so that it lies above any dialog there. -->
  <AppDialog v-if="answer" :title="title" @close="answer(false)">
    <p>Your changes are saved on this PC. They stay here until they are sent.</p>
    <!-- "Keep open" is first, so the dialog focuses it. -->
    <div class="actions">
      <AppButton variant="secondary" @click="answer(false)">Keep open</AppButton>
      <AppButton @click="answer(true)">Close anyway</AppButton>
    </div>
  </AppDialog>
</template>

<style scoped>
.actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-sm);
}
</style>
