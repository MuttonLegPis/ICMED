<script setup lang="ts">
import { computed, onMounted, onUnmounted } from 'vue'
import { useAdapter } from '../adapters/DataAdapter'
import { changes } from '../messages'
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

const state = computed(() => status.value?.state)
// Only these two are announced; the others change all day.
const announced = computed(() => state.value === 'offline' || state.value === 'notSyncing')

const text = computed(() => {
  if (!status.value) return ''
  const { waiting, secondsSinceSync } = status.value
  switch (status.value.state) {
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
</script>

<template>
  <header>
    <span class="unit">{{ UNIT_NAMES[clinicId] }} Unit</span>
    <div class="sync">
      <span class="live" role="status">
        <span v-if="announced" class="state" :class="state"><span class="dot" aria-hidden="true" />{{ text }}</span>
      </span>
      <span v-if="state && !announced" class="state" :class="state"><span class="dot" aria-hidden="true" />{{ text }}</span>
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

.state {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--space-sm);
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

.notSyncing {
  color: var(--color-destructive);
  font-weight: var(--label-weight);
}

/* A ring, so it differs from Offline without colour. */
.notSyncing .dot {
  border: var(--accent-line-width) solid var(--color-destructive);
}
</style>
