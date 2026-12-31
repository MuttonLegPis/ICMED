<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AdapterError, useAdapter, type Patient } from '../adapters/DataAdapter'
import AppButton from '../components/AppButton.vue'
import AppHeader from '../components/AppHeader.vue'
import DeleteDialog from '../components/DeleteDialog.vue'
import PatientDetails from '../components/PatientDetails.vue'
import RefreshNotice from '../components/RefreshNotice.vue'
import VisitList from '../components/VisitList.vue'
import { homeState } from '../home-state'
import { formatIstDate } from '../ist-date'
import { useSession } from '../session'
import { searchOpen, useShortcut } from '../shortcuts'
import { useSyncStatus } from '../sync-status'
import { UNIT_NAMES } from '../types/session'

const adapter = useAdapter()
const route = useRoute()
const router = useRouter()
const { session } = useSession()
const unit = computed(() => (session.value?.kind === 'unlocked' ? session.value.clinicId : null))

const patient = ref<Patient>()
const failed = ref<'unread' | 'trashed'>()
const heading = ref<HTMLElement>()
const bar = ref<HTMLElement>()
let observer: ResizeObserver | undefined
let shown = true // false once the page is left, when a late answer must do nothing

// What the other unit changed stays off the screen until Refresh (D-04).
const list = ref<InstanceType<typeof VisitList>>()
const notice = ref<'changed' | 'failed'>()
const trashed = ref(false) // the other unit deleted the case file that is open
const { status } = useSyncStatus()
let reads = 0

useShortcut('new', () => list.value?.newVisit())
useShortcut('print', () => list.value?.print())
useShortcut('reopen', () => failed.value && load())

function read() {
  reads++
  const id = String(route.params.id)
  const heard = list.value?.reading() // asked before the read, told with its answer
  return Promise.all([adapter.getPatient(id), adapter.listVisits(id), heard])
}

// In Trash is not a failed read: the page has its own notice for it.
function unread(error: unknown) {
  if (error instanceof AdapterError && error.code === 'in_trash') {
    trashed.value = true
    notice.value = undefined
  } else notice.value = 'failed'
}

async function compare() {
  if (!patient.value) return
  const answer = read()
  const mine = reads
  try {
    const [fresh, visits, heard] = await answer
    // A later read knows better.
    if (!shown || mine !== reads) return
    trashed.value = false
    heard?.(visits)
    const changed = JSON.stringify(fresh) !== JSON.stringify(patient.value) || list.value!.differs(visits)
    notice.value = changed ? 'changed' : undefined
  } catch (error) {
    if (shown && mine === reads) unread(error)
  }
}

const revision = () => status.value?.revision ?? 0
watch(revision, compare)
// What arrived during the first load was not compared: nothing was there to compare with.
const openedAt = revision()
function loaded() {
  if (revision() !== openedAt) compare()
}

/** Shows what is stored now. False when it could not be read, or the page was left. */
async function refresh() {
  try {
    const [fresh, visits, heard] = await read()
    if (!shown) return false
    patient.value = fresh
    heard?.(visits)
    list.value!.show(visits)
    notice.value = undefined
    trashed.value = false
    return true
  } catch (error) {
    if (shown) unread(error)
    return false
  }
}

// The button goes with the notice, so focus moves to the name.
async function pressRefresh() {
  if (!(await refresh()) && !trashed.value) return
  await nextTick()
  heading.value?.focus({ preventScroll: true })
}

// The first read, and another when the first did not give the patient.
async function load() {
  failed.value = undefined
  try {
    patient.value = await adapter.getPatient(String(route.params.id))
  } catch (error) {
    failed.value = error instanceof AdapterError && error.code === 'in_trash' ? 'trashed' : 'unread'
  }
  await nextTick()
  heading.value?.focus()
}

const deleting = ref(false) // the question about the whole case file is open

async function askDelete() {
  // Typed text is saved first, and without a save there is no question.
  if (!(await list.value!.save()) || !shown) return
  // Ctrl+K during the save: the question would lie under the search pop-up.
  searchOpen.value = false
  await nextTick()
  deleting.value = true
}

async function deleted() {
  deleting.value = false
  await nextTick()
  // Its row is gone, so Home focuses the active tab.
  homeState.openedId = undefined
  router.replace({ name: 'home' })
}

onMounted(async () => {
  // So nothing scrolled to or focused ends up behind the sticky bar.
  observer = new ResizeObserver(() => {
    document.documentElement.style.setProperty('--bar-height', `${bar.value?.offsetHeight ?? 0}px`)
  })
  if (bar.value) observer.observe(bar.value)
  await load()
})
onUnmounted(() => {
  shown = false
  observer?.disconnect()
  document.documentElement.style.removeProperty('--bar-height')
})
</script>

<template>
  <template v-if="unit">
    <AppHeader :clinic-id="unit" />
    <!-- A sibling of main: a sticky element only sticks within its parent. -->
    <div ref="bar" class="patient-bar">
      <div class="column">
        <AppButton variant="link" @click="router.push({ name: 'home' })">Back to patients</AppButton>
        <div class="who">
          <template v-if="patient">
            <h1 ref="heading" class="name" tabindex="-1" :title="patient.fullName">{{ patient.fullName }}</h1>
            <PatientDetails :patient="patient" />
          </template>
          <h1 v-else-if="failed" ref="heading" tabindex="-1">
            {{ failed === 'trashed' ? 'This case file is in Trash.' : 'This case file could not be opened.' }}
          </h1>
        </div>
        <span v-if="trashed" class="moved" role="status">Moved to Trash at the other unit</span>
        <RefreshNotice v-else-if="notice" :failed="notice === 'failed'" @refresh="pressRefresh" />
        <AppButton
          v-if="patient && !trashed"
          variant="secondary"
          @click="router.push({ name: 'patient-edit', params: { id: patient.id } })"
        >
          Edit patient
        </AppButton>
        <AppButton v-if="trashed || failed === 'trashed'" variant="secondary" @click="router.push({ name: 'trash' })">
          Open Trash
        </AppButton>
      </div>
    </div>
    <main>
      <template v-if="patient">
        <div v-if="patient.address">
          <p class="label">Address</p>
          <p class="address">{{ patient.address }}</p>
        </div>
        <p v-if="patient.openedDate" class="muted">
          Registered at {{ UNIT_NAMES[patient.clinicId] }} on {{ formatIstDate(new Date(patient.openedDate)) }}
        </p>
        <p v-if="patient.duplicateCode" class="duplicate">
          Another patient also has code {{ patient.patientCode }}.
        </p>
        <VisitList
          ref="list"
          :patient="patient"
          :trashed="trashed"
          :refresh="refresh"
          @unread="notice = 'failed'"
          @gone="compare"
          @loaded="loaded"
        />
        <AppButton class="delete" variant="secondary" :disabled="trashed" @click="askDelete">Delete case file</AppButton>
        <DeleteDialog
          v-if="deleting"
          title="Delete this case file?"
          :text="`${patient.fullName}${patient.patientCode ? ` (${patient.patientCode})` : ''}: the case file and all its visits will move to Trash. You can restore them from there.`"
          :action="() => adapter.deleteCaseFile(patient!.id)"
          @close="deleting = false"
          @deleted="deleted"
        />
      </template>
    </main>
  </template>
</template>

<style scoped>
.patient-bar {
  position: sticky;
  top: var(--header-height);
  z-index: 2;
  display: flex;
  align-items: center;
  min-height: var(--space-3xl);
  padding: var(--space-sm) 0;
  background: var(--color-dominant);
  border-bottom: var(--border-width) solid var(--color-border);
}

.column,
main {
  max-width: var(--content-max-width);
  margin: 0 auto;
}

.column {
  display: flex;
  align-items: center;
  gap: var(--space-md);
  width: 100%;
  padding: 0 var(--space-lg);
}

.column > button {
  flex-shrink: 0;
}

.moved {
  flex-shrink: 0;
  color: var(--color-destructive);
  font-weight: var(--label-weight);
  white-space: nowrap;
}

.who {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-xs);
  min-width: 0;
}

h1 {
  overflow-wrap: anywhere;
}

main {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
  padding: var(--space-xl) var(--space-lg) var(--space-3xl);
}

/* With the gap of main, 48px below the last card. */
.delete {
  align-self: flex-start;
  margin-top: var(--space-lg);
}

.label {
  font-weight: var(--label-weight);
}

.address {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.muted {
  color: var(--color-text-muted);
}

.duplicate {
  color: var(--color-destructive);
}
</style>
