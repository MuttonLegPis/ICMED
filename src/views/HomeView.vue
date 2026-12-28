<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAdapter, type Patient } from '../adapters/DataAdapter'
import AppButton from '../components/AppButton.vue'
import AppHeader from '../components/AppHeader.vue'
import EmptyState from '../components/EmptyState.vue'
import NoticeBanner from '../components/NoticeBanner.vue'
import PatientTable from '../components/PatientTable.vue'
import { useSession } from '../session'
import { UNIT_NAMES, type Notice } from '../types/session'

const NOTICES: Record<Notice, string> = {
  password_changed:
    'The password for this unit has changed. Next time you open the app, log in with the new password.',
  recovery_session:
    'Opened with the recovery code. Changes stay on this PC until you next log in with the password.',
}
const PAGE = 50

const adapter = useAdapter()
const { session } = useSession()
const router = useRouter()
const home = computed(() => (session.value?.kind === 'unlocked' ? session.value : null))

const patients = ref<Patient[]>() // undefined until the first answer
const failed = ref(false)
const end = ref<HTMLElement>()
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
  // The observer reports only changes, so start again: the end may still be in view.
  observer?.disconnect()
  if (end.value && !ended && !failed.value) observer?.observe(end.value)
}

function open(patient: Patient) {
  router.push({ name: 'patient', params: { id: patient.id } })
}

onMounted(() => {
  observer = new IntersectionObserver((entries) => {
    if (!ended && !failed.value && entries.some((entry) => entry.isIntersecting)) load()
  })
  load()
})
onUnmounted(() => observer?.disconnect())
</script>

<template>
  <template v-if="home">
    <AppHeader :clinic-id="home.clinicId" />
    <NoticeBanner v-if="home.notice">{{ NOTICES[home.notice] }}</NoticeBanner>
    <main>
      <div class="title">
        <h1>Patients</h1>
        <AppButton @click="router.push({ name: 'patient-new' })">New patient</AppButton>
      </div>
      <section>
        <div>
          <h2>Recent patients</h2>
          <p class="muted">Registered at {{ UNIT_NAMES[home.clinicId] }}, newest first</p>
        </div>
        <template v-if="patients">
          <EmptyState
            v-if="!patients.length"
            heading="No patients yet"
            :body="`Patients registered at ${UNIT_NAMES[home.clinicId]} will be listed here. Select New patient to add the first one.`"
          />
          <PatientTable v-else :patients="patients" @open="open" />
        </template>
        <div v-if="failed" class="failed">
          <p role="alert">Could not load patients.</p>
          <AppButton variant="secondary" @click="load()">Try again</AppButton>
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
</style>
