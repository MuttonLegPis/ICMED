<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import { useAdapter, type CaseFileRow, type SyncStatus } from './adapters/DataAdapter'
import { mayClose } from './before-close'
import AppButton from './components/AppButton.vue'
import AppDialog from './components/AppDialog.vue'
import SearchDialog from './components/SearchDialog.vue'
import { resetHomeState } from './home-state'
import { notSentTitle, sendingTitle } from './messages'
import { useSession } from './session'
import { runShortcut, saving, searchOpen } from './shortcuts'
import type { SessionState } from './types/session'

const SCREENS: Record<SessionState['kind'], string> = {
  setup_required: 'setup',
  locked: 'login',
  unlocked: 'home',
  startup_error: 'startup-error',
}
// An unlocked session may also be on a patient screen, in Trash or in Settings.
const UNLOCKED_ROUTES = ['home', 'patient-new', 'patient', 'patient-edit', 'trash', 'settings']

const adapter = useAdapter()
const { session, setSession } = useSession()
const route = useRoute()
const router = useRouter()
const screen = computed(() => session.value && SCREENS[session.value.kind])
const shown = computed(() =>
  screen.value === 'home' ? UNLOCKED_ROUTES.includes(String(route.name)) : route.name === screen.value,
)

const unit = computed(() => (session.value?.kind === 'unlocked' ? session.value.clinicId : null))

setSession(null)
watch(screen, (name) => {
  searchOpen.value = false
  // A reset PC may be set up as the other unit, so nothing of this Home is kept (D-10).
  if (name === 'setup') resetHomeState()
  if (name) router.replace({ name })
})

async function openPatient(patient: CaseFileRow) {
  searchOpen.value = false
  // So the pop-up has given the focus back to the note before leaving it may ask.
  await nextTick()
  // Already there; a case file that could not be read is read again.
  if (route.name === 'patient' && route.params.id === patient.id) return runShortcut('reopen')
  await router.push({ name: 'patient', params: { id: patient.id } })
}

const search = ref<InstanceType<typeof SearchDialog>>()

// The one listener for Ctrl+K, Ctrl+N, Ctrl+S and Ctrl+P. By the place of the key, so any keyboard layout works.
function onShortcut(event: KeyboardEvent) {
  const { code } = event
  // Alt also excludes AltGr, which Windows sends with Ctrl.
  if (!event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
  if (code !== 'KeyK' && code !== 'KeyN' && code !== 'KeyS' && code !== 'KeyP') return
  // On every screen: the webview must not search, open a window, or save or print the page.
  event.preventDefault()
  if (event.repeat || !unit.value || saving.value) return
  if (searchOpen.value) {
    if (code === 'KeyK') search.value?.select()
    return
  }
  // Only AppDialog has this role.
  if (document.querySelector('[role="dialog"]')) return
  if (code === 'KeyK') searchOpen.value = true
  else if (code === 'KeyS') runShortcut('save')
  else if (code === 'KeyP') runShortcut('print')
  else if (route.name === 'home' || route.name === 'patient-edit') router.push({ name: 'patient-new' })
  else runShortcut('new')
}
onMounted(() => window.addEventListener('keydown', onShortcut))
onUnmounted(() => window.removeEventListener('keydown', onShortcut))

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
  // The pop-up would lie over the question that a failed save asks.
  searchOpen.value = false
  await nextTick()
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
  <RouterView v-if="screen && shown" v-slot="{ Component, route: current }">
    <!-- Keyed, or the router would show one patient's screen for the next. -->
    <component :is="Component" :key="current.path" />
  </RouterView>
  <SearchDialog v-if="searchOpen && unit" ref="search" :clinic-id="unit" @open="openPatient" @close="searchOpen = false" />
  <!-- After the screen and the search, so that it lies above any dialog there. -->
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
