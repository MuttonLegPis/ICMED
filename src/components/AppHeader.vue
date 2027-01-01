<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAdapter } from '../adapters/DataAdapter'
import { formatIstDate } from '../ist-date'
import { changes } from '../messages'
import { saving, searchOpen } from '../shortcuts'
import AppButton from './AppButton.vue'
import NoticeBanner from './NoticeBanner.vue'
import PasswordDialog from './PasswordDialog.vue'
import { useSession } from '../session'
import { useSyncStatus } from '../sync-status'
import { UNIT_NAMES, type ClinicId, type Notice } from '../types/session'

defineProps<{ clinicId: ClinicId }>()

// The header may wrap, so what sticks below it needs its real height. Not cleared on unmount:
// the next screen's header mounts first and has already set it.
const header = ref<HTMLElement>()
const resized = new ResizeObserver(() =>
  document.documentElement.style.setProperty('--header-height', `${header.value?.offsetHeight ?? 0}px`),
)

// A session with a notice has no password, so it cannot sync (D-02).
const NOTICES: Record<Notice, string> = {
  recovery_session:
    'Not syncing: this session was opened with the recovery code. Select Enter password to send changes.',
  password_changed:
    'Not syncing: the password for this unit has changed. Select Enter password and type the new one.',
}
const CLOCK_WRONG =
  "This PC's clock is wrong. In Windows Settings, open Time & language, then Date & time, and turn on Set time automatically."

function backupFailed(last: string | null) {
  const good = last ? `Last good backup: ${formatIstDate(new Date(last))}` : 'There is no backup on this PC yet'
  return `Backup failed. ${good}. Free some disk space, then close and reopen icmed. If this stays, contact the developer.`
}

const adapter = useAdapter()
const route = useRoute()
const router = useRouter()
const { session } = useSession()
const { status, setStatus } = useSyncStatus()
const notice = computed(() => (session.value?.kind === 'unlocked' ? session.value.notice : null))
// Only once the status has answered, so the button a banner names is there.
const banners = computed(() =>
  status.value
    ? [
        notice.value && NOTICES[notice.value],
        status.value.clockWrong && CLOCK_WRONG,
        status.value.backupFailed && backupFailed(status.value.lastBackup),
      ].filter(Boolean)
    : [],
)

let shown = true
let timer: ReturnType<typeof setInterval>

async function read() {
  try {
    const answer = await adapter.getSyncStatus()
    if (shown) setStatus(answer)
  } catch {
    // The last status stays.
  }
}

onMounted(() => {
  resized.observe(header.value!)
  void read()
  timer = setInterval(read, 1000)
})
onUnmounted(() => {
  shown = false
  clearInterval(timer)
  resized.disconnect()
})

const pressing = ref(false)

async function syncNow() {
  if (pressing.value) return
  pressing.value = true
  // "Syncing" stays for at least a second, so a quick cycle is still seen.
  const [answer] = await Promise.allSettled([adapter.syncNow(), new Promise((done) => setTimeout(done, 1000))])
  if (!shown) return
  if (answer.status === 'fulfilled') setStatus(answer.value)
  pressing.value = false
}

// Without a password the same button asks for it (D-02).
const asking = ref(false)

function press() {
  if (notice.value) asking.value = true
  else void syncNow()
}

function unlocked() {
  asking.value = false
  void syncNow()
}

const state = computed(() => (pressing.value ? 'syncing' : status.value?.state))
// Only these two are announced; the others change all day.
const announced = computed(() => state.value === 'offline' || state.value === 'notSyncing')

const text = computed(() => {
  if (!status.value) return ''
  const { waiting, secondsSinceSync } = status.value
  switch (state.value!) {
    case 'synced': {
      const minutes = Math.floor((secondsSinceSync ?? 0) / 60)
      if (minutes < 1) return 'Synced · just now'
      return `Synced · ${minutes} ${minutes === 1 ? 'min' : 'mins'} ago`
    }
    case 'syncing':
      return waiting ? `Syncing ${changes(waiting)}…` : 'Syncing…'
    case 'offline':
      return 'Offline — Saving locally'
    case 'notSyncing':
      return 'Not syncing — saved on this PC'
  }
})

// The patient whose record the server refused (D-03).
const refused = computed(() => {
  const [name, ...others] = status.value?.refused ?? []
  if (name === undefined) return ''
  const who = `${others.length ? 'records' : 'a record'} for ${name}${others.length ? ` and ${others.length} more` : ''}`
  return `Not synced: ${who}.${notice.value ? '' : ' Sync Now tries again.'}`
})
</script>

<template>
  <header ref="header">
    <span class="unit">{{ UNIT_NAMES[clinicId] }} Unit</span>
    <div class="buttons">
      <!-- On its own page a press does nothing: the router ignores a push to where it is. -->
      <AppButton
        class="home"
        variant="secondary"
        :disabled="saving"
        :aria-current="route.name === 'home' ? 'page' : undefined"
        @click="router.push({ name: 'home' })"
      >
        Home
      </AppButton>
      <!-- A press must not take the focus, or a note box loses it before the pop-up remembers it.
           Home has its own Search beside the unit filter. -->
      <AppButton
        v-if="route.name !== 'home'"
        class="search"
        variant="secondary"
        title="Search (Ctrl+K)"
        aria-keyshortcuts="Control+K"
        :disabled="saving"
        @mousedown.prevent
        @click="searchOpen = true"
      >
        Search
      </AppButton>
      <AppButton
        class="trash"
        variant="secondary"
        :disabled="saving"
        :aria-current="route.name === 'trash' ? 'page' : undefined"
        @click="router.push({ name: 'trash' })"
      >
        Trash
      </AppButton>
      <AppButton
        class="settings"
        variant="secondary"
        :disabled="saving"
        :aria-current="route.name === 'settings' ? 'page' : undefined"
        @click="router.push({ name: 'settings' })"
      >
        Settings
      </AppButton>
    </div>
    <div class="sync">
      <span class="live" role="status">
        <span v-if="refused" class="refused">
          <span class="dot" aria-hidden="true" />
          <span class="message">{{ refused }}</span>
        </span>
        <span v-if="announced" class="state" :class="state"><span class="dot" aria-hidden="true" />{{ text }}</span>
      </span>
      <!-- The header never says Synced while a record is refused. -->
      <span v-if="state && !announced && !(refused && state === 'synced')" class="state" :class="state">
        <span class="dot" :class="{ spinner: state === 'syncing' }" aria-hidden="true" />{{ text }}
      </span>
      <AppButton v-if="status" variant="secondary" @click="press">
        {{ notice ? 'Enter password' : 'Sync Now' }}
      </AppButton>
    </div>
  </header>
  <!-- Not in the header, so they scroll away with the page. -->
  <NoticeBanner v-for="banner in banners" :key="String(banner)">{{ banner }}</NoticeBanner>
  <!-- Not in the header either: its stacking level would leave the patient bar over the dialog. -->
  <PasswordDialog v-if="asking" :unit="UNIT_NAMES[clinicId]" @close="asking = false" @unlocked="unlocked" />
</template>

<style scoped>
header {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  column-gap: var(--space-md);
  padding: 0 var(--space-lg);
  background: var(--color-dominant);
  border-bottom: var(--accent-line-width) solid var(--color-accent);
  white-space: nowrap;
}

.buttons {
  display: flex;
  flex-shrink: 0;
  gap: var(--space-sm);
}

/* Each line of the header is this high, so one line with its border is the minimum height. */
.buttons,
.sync {
  align-items: center;
  min-height: calc(var(--header-min-height) - var(--accent-line-width));
}

.buttons [aria-current] {
  background: var(--color-secondary);
  border: var(--accent-line-width) solid var(--color-accent);
}

.unit {
  flex-shrink: 0;
  color: var(--color-accent);
  font-weight: var(--label-weight);
}

.sync,
.live {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  min-width: 0;
}

.sync {
  margin-left: auto;
}

.state,
.refused {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}

.state,
.sync > button {
  flex-shrink: 0;
}

/* A long name wraps the message onto more lines, so nothing is cut off. */
.refused,
.message {
  min-width: 0;
}

.message {
  white-space: normal;
  overflow-wrap: anywhere;
}

.dot {
  flex-shrink: 0;
  width: var(--space-sm);
  height: var(--space-sm);
  border-radius: 50%;
}

.synced,
.syncing {
  color: var(--color-text-muted);
}

.synced .dot {
  background: var(--color-status-ok);
}

.syncing .dot {
  background: var(--color-status-busy);
}

.offline .dot {
  background: var(--color-status-offline);
}

.notSyncing,
.refused {
  color: var(--color-destructive);
  font-weight: var(--label-weight);
}

/* A ring, so it differs from Offline without colour. */
.notSyncing .dot,
.refused .dot {
  border: var(--accent-line-width) solid var(--color-destructive);
}

/* With reduced motion the dot stays still: base.css would leave a ring that does not turn, like Not syncing. */
@media (prefers-reduced-motion: no-preference) {
  .syncing .spinner {
    width: var(--space-md);
    height: var(--space-md);
    border: var(--accent-line-width) solid var(--color-border);
    border-top-color: var(--color-status-busy);
    background: none;
    animation: spin 1s linear infinite;
  }
}

@keyframes spin {
  to {
    transform: rotate(1turn);
  }
}
</style>
