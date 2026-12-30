<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useAdapter } from '../adapters/DataAdapter'
import { changes } from '../messages'
import AppButton from './AppButton.vue'
import { useSyncStatus } from '../sync-status'
import { UNIT_NAMES, type ClinicId } from '../types/session'

defineProps<{ clinicId: ClinicId }>()

const adapter = useAdapter()
const { status, setStatus } = useSyncStatus()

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
  void read()
  timer = setInterval(read, 1000)
})
onUnmounted(() => {
  shown = false
  clearInterval(timer)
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

// The patient whose record the server refused (D-03), split so that only the name is cut.
const refused = computed(() => {
  const [name, ...others] = status.value?.refused ?? []
  if (name === undefined) return null
  return {
    name,
    before: `Not synced: ${others.length ? 'records' : 'a record'} for `,
    after: `${others.length ? ` and ${others.length} more` : ''}. Sync Now tries again.`,
  }
})
</script>

<template>
  <header>
    <span class="unit">{{ UNIT_NAMES[clinicId] }} Unit</span>
    <div class="sync">
      <span class="live" role="status">
        <span v-if="refused" class="refused">
          <span class="dot" aria-hidden="true" />
          <span class="message">
            <span>{{ refused.before }}</span>
            <span class="name" :title="refused.name">{{ refused.name }}</span>
            <span>{{ refused.after }}</span>
          </span>
        </span>
        <span v-if="announced" class="state" :class="state"><span class="dot" aria-hidden="true" />{{ text }}</span>
      </span>
      <!-- The header never says Synced while a record is refused. -->
      <span v-if="state && !announced && !(refused && state === 'synced')" class="state" :class="state">
        <span class="dot" aria-hidden="true" />{{ text }}
      </span>
      <AppButton v-if="status" variant="secondary" @click="syncNow">Sync Now</AppButton>
    </div>
  </header>
</template>

<style scoped>
header {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  height: var(--header-height);
  padding: 0 var(--space-lg);
  background: var(--color-dominant);
  border-bottom: var(--accent-line-width) solid var(--color-accent);
  white-space: nowrap;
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

/* Only the name may shrink; pre keeps the spaces on both sides of it. */
.refused,
.message,
.name {
  min-width: 0;
}

.message {
  display: flex;
  white-space: pre;
}

.message > :not(.name) {
  flex-shrink: 0;
}

.name {
  overflow: hidden;
  text-overflow: ellipsis;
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
  background: var(--color-destructive);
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
</style>
