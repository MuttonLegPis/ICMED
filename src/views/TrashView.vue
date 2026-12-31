<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAdapter, type TrashRow } from '../adapters/DataAdapter'
import AppButton from '../components/AppButton.vue'
import AppHeader from '../components/AppHeader.vue'
import EmptyState from '../components/EmptyState.vue'
import ListSpinner from '../components/ListSpinner.vue'
import NotePreview from '../components/NotePreview.vue'
import PatientCode from '../components/PatientCode.vue'
import RefreshNotice from '../components/RefreshNotice.vue'
import { formatShortDate } from '../ist-date'
import { useSession } from '../session'
import { useSyncStatus } from '../sync-status'

const adapter = useAdapter()
const router = useRouter()
const { session } = useSession()
const unit = computed(() => (session.value?.kind === 'unlocked' ? session.value.clinicId : null))

const rows = ref<TrashRow[]>() // undefined until the answer
const unread = ref(false) // the list could not be read
const heading = ref<HTMLElement>()
const body = ref<HTMLElement>()
let shown = true // false once the page is left, when a late answer must do nothing

const restoring = ref<string>() // the group being restored
const result = ref('') // what the last restore did
const failed = ref(false)

const day = (instant: string) => formatShortDate(new Date(instant))
const what = (row: TrashRow) => (row.visitDate ? `visit of ${day(row.visitDate)} for` : 'case file of')

// What sync brought stays off the list until Refresh (D-04).
const notice = ref<'changed' | 'failed'>()
const { status } = useSyncStatus()
const revision = () => status.value?.revision ?? 0
let loads = 0 // only the answer to the latest load counts, and it makes older comparisons void
let comparisons = 0

/** Reads the list and shows it. False when a later load or leaving has made the answer useless. */
async function show() {
  const mine = ++loads
  const at = revision()
  const found = await adapter.listTrash()
  if (!shown || mine !== loads) return false
  rows.value = found
  notice.value = undefined
  // Records that arrived while it was on its way may be missing from the answer.
  if (revision() !== at) compare()
  return true
}

async function compare() {
  if (!rows.value) return
  const load = loads
  const mine = ++comparisons
  const stale = () => !shown || load !== loads || mine !== comparisons
  try {
    const fresh = await adapter.listTrash()
    if (!stale()) notice.value = JSON.stringify(fresh) === JSON.stringify(rows.value) ? undefined : 'changed'
  } catch {
    if (!stale()) notice.value = 'failed'
  }
}

watch(revision, compare)

async function load() {
  unread.value = false
  try {
    await show()
  } catch {
    if (shown) unread.value = true
  }
}

// The pressed button goes, so focus moves to the heading.
function retry() {
  heading.value?.focus()
  load()
}

async function refresh() {
  // A restore reads the list itself.
  if (restoring.value) return
  try {
    if (!(await show())) return
  } catch {
    if (shown) notice.value = 'failed'
    return
  }
  await nextTick()
  // The button went with the notice.
  heading.value?.focus({ preventScroll: true })
}

onMounted(() => {
  heading.value?.focus()
  load()
})
onUnmounted(() => (shown = false))

// The other unit may have deleted the case file after this list was read, and then the restored
// visit stays hidden. A row has no patient id, so the case file is told by the code and the name,
// or by the code alone when no live patient has it (a rename came with the delete).
// shortcut: a renamed patient whose code another live patient shares is missed; add patient_id to
// TrashRow if codes are ever duplicated often.
const stillHidden = (row: TrashRow) =>
  !!row.visitDate &&
  !!rows.value?.some(
    (file) =>
      !file.visitDate &&
      file.patientCode === row.patientCode &&
      (file.fullName === row.fullName || (!!file.patientCode && !file.duplicateCode)),
  )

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
  if (!failed.value) {
    // A restored case file can bring back the row of a visit that was trashed before it.
    try {
      await show()
    } catch {
      // The old rows are wrong now, and dropping one could leave a false "Trash is empty".
      rows.value = undefined
      unread.value = true
    }
    if (!shown) return
  }
  restoring.value = undefined
  const hidden = stillHidden(row)
    ? ', but the case file is still in Trash. Restore the case file to see the visit'
    : ''
  result.value = failed.value ? 'Could not restore. Try again.' : `Restored the ${what(row)} ${row.fullName}${hidden}.`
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
      <div class="about">
        <p class="muted">Deleted at either unit, newest first.</p>
        <RefreshNotice v-if="notice && rows" :failed="notice === 'failed'" @refresh="refresh" />
      </div>
      <p role="status" :class="{ error: failed }">{{ result }}</p>
      <EmptyState
        v-if="rows && !rows.length"
        heading="Trash is empty"
        body="Deleted visits and case files are listed here, and you can restore them."
      />
      <table v-else-if="rows">
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Code</th>
            <th scope="col">Deleted</th>
            <th scope="col">Note</th>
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
            <td class="note">
              <NotePreview v-if="row.note" :note="row.note" />
              <p v-else class="muted">No visits</p>
            </td>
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
      <div v-else-if="unread" class="unread">
        <p role="alert">Could not load Trash.</p>
        <AppButton variant="secondary" @click="retry">Try again</AppButton>
      </div>
      <ListSpinner v-else label="Loading Trash" />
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

/* The name and the note share the room that is left: the name wraps, the note's lines are cut. */
.name {
  width: 30%;
  white-space: normal;
  overflow-wrap: anywhere;
}

.note {
  width: 70%;
  max-width: 0;
  white-space: normal;
}

.about {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
}

.unread {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-md);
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
