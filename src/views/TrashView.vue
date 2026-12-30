<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAdapter, type TrashRow } from '../adapters/DataAdapter'
import AppButton from '../components/AppButton.vue'
import AppHeader from '../components/AppHeader.vue'
import PatientCode from '../components/PatientCode.vue'
import { formatShortDate } from '../ist-date'
import { useSession } from '../session'

const adapter = useAdapter()
const router = useRouter()
const { session } = useSession()
const unit = computed(() => (session.value?.kind === 'unlocked' ? session.value.clinicId : null))

const rows = ref<TrashRow[]>() // undefined until the answer
const heading = ref<HTMLElement>()
const body = ref<HTMLElement>()
let shown = true // false once the page is left, when a late answer must do nothing

const restoring = ref<string>() // the group being restored
const result = ref('') // what the last restore did
const failed = ref(false)

const day = (instant: string) => formatShortDate(new Date(instant))
const what = (row: TrashRow) => (row.visitDate ? `visit of ${day(row.visitDate)} for` : 'case file of')

onMounted(async () => {
  heading.value?.focus()
  const found = await adapter.listTrash()
  if (shown) rows.value = found
})
onUnmounted(() => (shown = false))

async function restore(row: TrashRow, at: number) {
  if (restoring.value) return
  restoring.value = row.groupId
  result.value = ''
  try {
    await adapter.restore(row.groupId)
    failed.value = false
  } catch {
    failed.value = true
  }
  if (!shown) return
  restoring.value = undefined
  if (!failed.value) rows.value = rows.value!.filter((r) => r.groupId !== row.groupId)
  result.value = failed.value ? 'Could not restore. Try again.' : `Restored the ${what(row)} ${row.fullName}.`
  await nextTick()
  // The same row after a failure, else the next one, else the previous one.
  const buttons = body.value?.querySelectorAll('button') ?? []
  ;(buttons[at] ?? buttons[at - 1] ?? heading.value)?.focus()
}
</script>

<template>
  <template v-if="unit">
    <AppHeader :clinic-id="unit" />
    <main>
      <div><AppButton variant="link" @click="router.back()">Back</AppButton></div>
      <h1 ref="heading" tabindex="-1">Trash</h1>
      <p class="muted">Deleted at either unit, newest first.</p>
      <p role="status" :class="{ error: failed }">{{ result }}</p>
      <table v-if="rows?.length">
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Code</th>
            <th scope="col">Deleted</th>
            <th scope="col"><span class="visually-hidden">Actions</span></th>
          </tr>
        </thead>
        <tbody ref="body">
          <tr v-for="(row, at) in rows" :key="row.id">
            <td class="name">
              <div class="label">{{ row.fullName }}</div>
              <div class="muted">{{ row.visitDate ? `Visit of ${day(row.visitDate)}` : 'Case file' }}</div>
            </td>
            <td><PatientCode :patient="row" /></td>
            <td>{{ day(row.deletedAt) }}</td>
            <td>
              <AppButton
                variant="secondary"
                :aria-label="`Restore ${what(row)} ${row.fullName}`"
                :disabled="!!restoring"
                @click="restore(row, at)"
              >
                {{ restoring === row.groupId ? 'Restoring…' : 'Restore' }}
              </AppButton>
            </td>
          </tr>
        </tbody>
      </table>
    </main>
  </template>
</template>

<style scoped>
main {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  max-width: var(--content-max-width);
  margin: 0 auto;
  padding: var(--space-xl) var(--space-lg) var(--space-lg);
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  padding: var(--space-sm);
  border-bottom: var(--border-width) solid var(--color-border);
  text-align: left;
  white-space: nowrap;
}

th {
  color: var(--color-text-muted);
  font-weight: var(--label-weight);
}

/* The name takes the room that is left, and is the only cell that wraps. */
.name {
  width: 100%;
  white-space: normal;
  overflow-wrap: anywhere;
}

.label {
  font-weight: var(--label-weight);
}

.muted {
  color: var(--color-text-muted);
}

.error {
  color: var(--color-destructive);
}
</style>
