<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAdapter, type Patient } from '../adapters/DataAdapter'
import AppButton from '../components/AppButton.vue'
import AppHeader from '../components/AppHeader.vue'
import EmptyState from '../components/EmptyState.vue'
import PatientTable from '../components/PatientTable.vue'
import RefreshNotice from '../components/RefreshNotice.vue'
import TextField from '../components/TextField.vue'
import { setReturnPoint, takeReturnPoint } from '../home-state'
import { useSession } from '../session'
import { useSyncStatus } from '../sync-status'
import { UNIT_NAMES } from '../types/session'

const PAGE = 50

const adapter = useAdapter()
const { session } = useSession()
const router = useRouter()
const home = computed(() => (session.value?.kind === 'unlocked' ? session.value : null))
const back = takeReturnPoint()

const patients = ref<Patient[]>() // undefined until the first answer
const failed = ref(false)
const end = ref<HTMLElement>()
const recent = ref<InstanceType<typeof PatientTable>>()
let loading = false
let ended = false
let observer: IntersectionObserver | undefined

async function load(limit = PAGE) {
  if (loading) return
  loading = true
  failed.value = false
  try {
    const page = await adapter.listRecentPatients(patients.value?.length ?? 0, limit)
    ended = page.length < limit
    patients.value = [...(patients.value ?? []), ...page]
  } catch {
    failed.value = true
  }
  loading = false
  watchEnd()
}

// The observer reports only changes, so start again: the end may still be in view.
function watchEnd() {
  observer?.disconnect()
  if (end.value && !ended && !failed.value) observer?.observe(end.value)
}

// What the other unit changed stays off the screen until Refresh (D-04).
const notice = ref<'changed' | 'failed'>()
const recentHeading = ref<HTMLElement>()
const { status } = useSyncStatus()

// As many rows as are shown, and a page more at the end of the list, so a new last patient is found.
const shownLimit = () => (patients.value?.length ?? 0) + (ended ? PAGE : 0)

async function compare() {
  const rows = patients.value
  if (!rows) return
  try {
    const fresh = await adapter.listRecentPatients(0, shownLimit())
    if (!shown) return
    // A page arrived meanwhile.
    if (rows !== patients.value) return compare()
    notice.value = JSON.stringify(fresh) === JSON.stringify(rows) ? undefined : 'changed'
  } catch {
    if (shown) notice.value = 'failed'
  }
}

watch(() => status.value?.revision ?? 0, compare)

// Not load(), which adds to the rows.
async function refresh() {
  // A page on its way would be added to the new rows.
  if (loading) return
  loading = true
  const limit = shownLimit()
  try {
    const rows = await adapter.listRecentPatients(0, limit)
    if (!shown) return
    ended = rows.length < limit
    patients.value = rows
    notice.value = undefined
    await nextTick()
    // The button went with the notice.
    recentHeading.value?.focus({ preventScroll: true })
  } catch {
    if (shown) notice.value = 'failed'
  }
  loading = false
  watchEnd()
}

// Pressing "Try again" removes the button, which would leave focus on body.
const failedBlock = ref<HTMLElement>()
async function retry() {
  const before = patients.value?.length ?? 0
  await load()
  await nextTick()
  if (failed.value) return failedBlock.value?.querySelector('button')?.focus()
  if (!before) return lookup.value?.focus()
  const next = patients.value?.[before] ?? patients.value?.at(-1)
  if (next) recent.value?.focus(next.id)
}

function open(patient: Patient) {
  router.push({ name: 'patient', params: { id: patient.id } })
}

function openRecent(patient: Patient) {
  setReturnPoint({ count: patients.value?.length ?? 0, scrollY: window.scrollY, focusId: patient.id })
  open(patient)
}

const lookup = ref<InstanceType<typeof TextField>>()
const text = ref('')
const lookupError = ref('')
const matches = ref<Patient[]>([])
let shown = true // false once the screen is left, when a late answer must do nothing
watch(text, () => {
  lookupError.value = ''
  matches.value = []
})

async function find() {
  const asked = text.value
  const found = await adapter.findPatientByCode(asked).catch(() => null)
  if (!shown || text.value !== asked) return
  if (found?.patients.length === 1) return open(found.patients[0])
  matches.value = found?.patients ?? []
  if (!found) lookupError.value = 'Could not search. Try again.'
  else if (!found.code) lookupError.value = 'Enter a patient code, for example VAS-12 or 12.'
  else if (!found.patients.length) {
    lookupError.value = `No patient has the code ${found.code}. Check the number and try again.`
  }
  lookup.value?.focus()
}

onMounted(async () => {
  observer = new IntersectionObserver((entries) => {
    if (!ended && !failed.value && entries.some((entry) => entry.isIntersecting)) load()
  })
  // After Back, the same number of rows in one request, so the old place exists again.
  await load(Math.max(PAGE, back?.count ?? 0))
  if (!back || !shown) return
  if (failed.value) return lookup.value?.focus()
  await nextTick()
  window.scrollTo(0, back.scrollY)
  recent.value?.focus(back.focusId)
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
      <div class="title">
        <h1>Patients</h1>
        <AppButton @click="router.push({ name: 'patient-new' })">New patient</AppButton>
      </div>
      <section>
        <form class="lookup" @submit.prevent="find">
          <div class="code">
            <TextField
              ref="lookup"
              v-model="text"
              label="Find by patient code"
              :helper="`For example VAS-12, or 12 for a ${UNIT_NAMES[home.clinicId]} patient.`"
              :error="lookupError"
              announce
              autocomplete="off"
              :autofocus="!back"
            />
          </div>
          <AppButton variant="secondary" type="submit">Open file</AppButton>
        </form>
        <PatientTable v-if="matches.length" :patients="matches" @open="open" />
      </section>
      <section class="recent">
        <div class="title">
          <div>
            <h2 ref="recentHeading" tabindex="-1">Recent patients</h2>
            <p class="muted">Registered at {{ UNIT_NAMES[home.clinicId] }}, newest first</p>
          </div>
          <RefreshNotice v-if="notice" :failed="notice === 'failed'" @refresh="refresh" />
        </div>
        <template v-if="patients">
          <EmptyState
            v-if="!patients.length"
            heading="No patients yet"
            :body="`Patients registered at ${UNIT_NAMES[home.clinicId]} will be listed here. Select New patient to add the first one.`"
          />
          <PatientTable v-else ref="recent" :patients="patients" @open="openRecent" />
        </template>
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
  align-items: center;
  justify-content: space-between;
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

.muted {
  color: var(--color-text-muted);
}

/* Focused by script after Refresh, and not a control. */
h2[tabindex='-1']:focus {
  outline: none;
}

.lookup {
  display: flex;
  align-items: flex-start;
  gap: var(--space-md);
}

.code {
  width: var(--card-width);
}

/* Level with the input, below its label. */
.lookup button {
  margin-top: calc(var(--body-line) + var(--space-xs));
}
</style>
