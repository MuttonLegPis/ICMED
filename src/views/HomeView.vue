<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { useAdapter, type CaseFileRow, type CaseFileSort } from '../adapters/DataAdapter'
import AppButton from '../components/AppButton.vue'
import AppHeader from '../components/AppHeader.vue'
import EmptyState from '../components/EmptyState.vue'
import PatientTable from '../components/PatientTable.vue'
import RefreshNotice from '../components/RefreshNotice.vue'
import SegmentedControl from '../components/SegmentedControl.vue'
import { homeState } from '../home-state'
import { useSession } from '../session'
import { useSyncStatus } from '../sync-status'
import { UNIT_NAMES, type ClinicId } from '../types/session'

const PAGE = 50
const UNITS: Record<ClinicId | 'all', string> = { ...UNIT_NAMES, all: 'All' }

interface Query {
  unit: ClinicId | 'all'
  sort: CaseFileSort
  descending: boolean
}

const adapter = useAdapter()
const { session } = useSession()
const router = useRouter()
const home = computed(() => (session.value?.kind === 'unlocked' ? session.value : null))

// What the controls hold, as they were left.
const unit = ref<Query['unit']>(homeState.unit ?? home.value?.clinicId ?? 'all')
const sort = ref(homeState.sort)
const descending = ref(homeState.descending)
const openedId = ref(homeState.openedId)
const chosen = computed<Query>(() => ({ unit: unit.value, sort: sort.value, descending: descending.value }))

// The last good answer and what it was asked for, so rows never stand under another caption or arrow.
// `next` is where the next page starts: the rows read, which can be more than the rows kept.
const list = shallowRef<{ query: Query; patients: CaseFileRow[]; next: number }>()
const view = computed(() => list.value?.query ?? chosen.value)

const tab = ref<HTMLButtonElement>()
const table = ref<InstanceType<typeof PatientTable>>()
const end = ref<HTMLElement>()
const failed = ref<{ offset: number; limit: number }>() // the request that did not answer
const spinning = ref(false)
let loading = false
let ended = false
let request = 0 // only the answer to the latest one counts
let shown = true // false once the screen is left, when a late answer must do nothing
let observer: IntersectionObserver | undefined

// What the other unit changed stays off the screen until Refresh (D-04).
const notice = ref<'changed' | 'failed'>()
const { status } = useSyncStatus()
const revision = () => status.value?.revision ?? 0
let checked = 0 // the revision the shown rows were last read or compared at

function read({ unit, sort, descending }: Query, offset: number, limit: number) {
  return adapter.listCaseFiles({ unit: unit === 'all' ? null : unit, sort, descending, offset, limit })
}

/** The first page of what is chosen, or with an offset the next page of what is shown.
 * False when a later load or leaving the screen has made the answer useless. */
async function load(offset = 0, limit = PAGE, again = false) {
  const mine = ++request
  const query = offset ? list.value!.query : chosen.value
  const at = revision()
  loading = true
  spinning.value = again || offset > 0 || !list.value
  failed.value = undefined
  try {
    const page = await read(query, offset, limit)
    if (!shown || mine !== request) return false
    const rows = offset ? list.value!.patients : []
    // Sync may have added patients ahead of this page, which then repeats rows that are shown.
    const have = new Set(rows.map((p) => p.id))
    list.value = { query, patients: [...rows, ...page.filter((p) => !have.has(p.id))], next: offset + page.length }
    ended = page.length < limit
    if (!offset) {
      notice.value = undefined
      checked = at
    }
  } catch {
    if (!shown || mine !== request) return false
    failed.value = { offset, limit }
  }
  loading = false
  spinning.value = false
  settled()
  return true
}

function settled() {
  // The observer reports only changes, so start again: the end may still be in view.
  observer?.disconnect()
  if (end.value && !ended && !failed.value) observer?.observe(end.value)
  // Records that arrived while a load ran may be missing from its answer.
  if (revision() !== checked) compare()
}

// As many rows as are shown, and a page more at the end of the list, so a new last patient is found.
const shownLimit = () => list.value!.patients.length + (ended ? PAGE : 0)

async function compare() {
  const rows = list.value
  // A running load compares when it ends.
  if (!rows || loading) return
  const at = revision()
  try {
    const fresh = await read(rows.query, 0, shownLimit())
    if (!shown || loading) return
    // A page arrived meanwhile.
    if (rows !== list.value) return compare()
    notice.value = JSON.stringify(fresh) === JSON.stringify(rows.patients) ? undefined : 'changed'
  } catch {
    if (!shown || loading || rows !== list.value) return
    notice.value = 'failed'
  }
  checked = at
}

watch(revision, compare)

// Not load(): it reads the shown rows again, and a failure belongs to the notice.
async function refresh() {
  // A page on its way would be added to the new rows.
  if (loading) return
  const mine = ++request
  const { query } = list.value!
  const limit = shownLimit()
  const at = revision()
  loading = true
  try {
    const patients = await read(query, 0, limit)
    if (!shown || mine !== request) return
    ended = patients.length < limit
    list.value = { query, patients, next: patients.length }
    notice.value = undefined
    checked = at
    // A failed next page no longer matters; a failed new choice still does.
    if (failed.value?.offset) failed.value = undefined
    await nextTick()
    // The button went with the notice.
    tab.value?.focus({ preventScroll: true })
  } catch {
    if (!shown || mine !== request) return
    notice.value = 'failed'
  }
  loading = false
  settled()
}

const failedBlock = ref<HTMLElement>()

async function choose() {
  window.scrollTo(0, 0)
  if (!(await load()) || !failed.value) return
  await nextTick()
  // The message is below the rows, and a choice that failed must not pass for one that found nobody.
  failedBlock.value?.scrollIntoView({ block: 'nearest' })
}

watch(unit, choose)
watch([unit, sort, descending], ([unit, sort, descending]) => Object.assign(homeState, { unit, sort, descending }))

function sortBy(column: CaseFileSort) {
  // After a failure the arrow still shows the old order, so the press starts from what is seen.
  const from = failed.value ? view.value : chosen.value
  descending.value = column === from.sort ? !from.descending : column === 'lastVisit'
  sort.value = column
  choose()
}

// Pressing "Try again" removes the button, which would leave focus on body.
async function retry() {
  const { offset, limit } = failed.value!
  const before = list.value?.patients.length ?? 0
  if (!(await load(offset, limit, true))) return
  await nextTick()
  if (failed.value) return failedBlock.value?.querySelector('button')?.focus()
  if (!offset) window.scrollTo(0, 0)
  const rows = list.value!.patients
  const next = offset ? (rows[before] ?? rows.at(-1)) : rows[0]
  if (next) table.value?.focus(next.id)
  else tab.value?.focus()
}

function open(patient: CaseFileRow) {
  openedId.value = homeState.openedId = patient.id
  router.push({ name: 'patient', params: { id: patient.id } })
}

const caption = computed(() =>
  view.value.unit === 'all' ? 'Registered at either unit' : `Registered at ${UNITS[view.value.unit]}`,
)
const emptyBody = computed(() => {
  const { unit } = view.value
  return unit === 'all' || unit === home.value?.clinicId
    ? 'Select New patient to add the first one.'
    : `Patients registered at ${UNITS[unit]} will be listed here after sync.`
})

// Here and not on unmount: the router has scrolled to the top by then.
onBeforeRouteLeave(() => {
  // With no rows yet, the place to return to is still the one kept before.
  if (!list.value) return
  const row = openedId.value ? table.value?.row(openedId.value) : undefined
  const box = row?.getBoundingClientRect()
  homeState.scrollY = window.scrollY
  homeState.count = list.value.patients.length
  homeState.openedInView = !!box && box.bottom > 0 && box.top < window.innerHeight
})

onMounted(async () => {
  observer = new IntersectionObserver((entries) => {
    if (loading || ended || failed.value || !list.value) return
    if (entries.some((entry) => entry.isIntersecting)) load(list.value.next)
  })
  tab.value?.focus()
  // On the way back, the same number of rows in one request, so the old place exists again.
  const { count, scrollY, openedInView } = homeState
  if (!(await load(0, Math.max(PAGE, count))) || failed.value) return
  await nextTick()
  window.scrollTo(0, scrollY)
  if (!openedId.value) return
  table.value?.focus(openedId.value)
  // Its row may have moved. "nearest" moves nothing when it is still on the screen.
  if (openedInView) table.value?.row(openedId.value)?.scrollIntoView({ block: 'nearest' })
})
onUnmounted(() => {
  shown = false
  observer?.disconnect()
})
</script>

<template>
  <template v-if="home">
    <AppHeader :clinic-id="home.clinicId" />
    <main>
      <h1 class="visually-hidden">Home</h1>
      <div class="title">
        <nav aria-label="Lists">
          <button ref="tab" type="button" class="tab" aria-current="page">All case files</button>
        </nav>
        <AppButton @click="router.push({ name: 'patient-new' })">New patient</AppButton>
      </div>
      <section>
        <div class="controls">
          <SegmentedControl v-model="unit" :options="UNITS" legend="Unit" hide-legend />
          <RefreshNotice v-if="notice" :failed="notice === 'failed'" @refresh="refresh" />
        </div>
        <p class="caption muted">{{ caption }}</p>
        <EmptyState v-if="list && !list.patients.length" heading="No patients yet" :body="emptyBody" />
        <PatientTable
          v-else
          ref="table"
          :patients="list?.patients ?? []"
          :sort="view.sort"
          :descending="view.descending"
          :opened-id="openedId"
          @sort="sortBy"
          @open="open"
        />
        <div v-if="spinning" class="loading" role="status">
          <span class="ring" aria-hidden="true" />
          <span class="text visually-hidden">Loading patients</span>
        </div>
        <div v-if="failed" ref="failedBlock" class="failed">
          <p role="alert">Could not load patients.</p>
          <AppButton variant="secondary" @click="retry">Try again</AppButton>
        </div>
        <!-- When this comes into view, the next page is loaded. -->
        <div ref="end" />
      </section>
    </main>
  </template>
</template>

<style scoped>
main {
  display: flex;
  flex-direction: column;
  gap: var(--space-lg);
  max-width: var(--content-max-width);
  margin: 0 auto;
  padding: var(--space-xl) var(--space-lg);
}

.title {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  border-bottom: var(--border-width) solid var(--color-border);
}

.title > button {
  margin-bottom: var(--space-sm);
}

nav {
  display: flex;
}

.tab {
  height: var(--control-height);
  padding: 0 var(--space-md);
  background: none;
  border: 0;
  border-bottom: var(--accent-line-width) solid transparent;
  color: var(--color-text-muted);
  font-weight: var(--label-weight);
  cursor: pointer;
}

.tab[aria-current='page'] {
  border-bottom-color: var(--color-accent);
  color: var(--color-text);
}

section,
.failed {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.failed {
  align-items: flex-start;
}

.controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
}

.muted {
  color: var(--color-text-muted);
}

.loading {
  display: flex;
  justify-content: center;
}

.ring {
  width: var(--body-line);
  height: var(--body-line);
  border: var(--accent-line-width) solid var(--color-border);
  border-top-color: var(--color-accent);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(1turn);
  }
}

/* The words instead of a ring that would have to turn. */
@media (prefers-reduced-motion: reduce) {
  .ring {
    display: none;
  }

  .loading .text {
    position: static;
    width: auto;
    height: auto;
    overflow: visible;
    clip-path: none;
  }
}
</style>
