<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAdapter, type Patient } from '../adapters/DataAdapter'
import AppButton from '../components/AppButton.vue'
import AppHeader from '../components/AppHeader.vue'
import EmptyState from '../components/EmptyState.vue'
import PatientDetails from '../components/PatientDetails.vue'
import { formatIstDate } from '../ist-date'
import { useSession } from '../session'
import { UNIT_NAMES } from '../types/session'

const adapter = useAdapter()
const route = useRoute()
const router = useRouter()
const { session } = useSession()
const unit = computed(() => (session.value?.kind === 'unlocked' ? session.value.clinicId : null))

const patient = ref<Patient>()
const failed = ref(false)
const heading = ref<HTMLElement>()
const bar = ref<HTMLElement>()
let observer: ResizeObserver | undefined

onMounted(async () => {
  // So nothing scrolled to or focused ends up behind the sticky bar, which grows with a long name.
  observer = new ResizeObserver(() => {
    document.documentElement.style.scrollPaddingTop = `${bar.value?.offsetHeight ?? 0}px`
  })
  if (bar.value) observer.observe(bar.value)
  try {
    patient.value = await adapter.getPatient(String(route.params.id))
  } catch {
    failed.value = true
  }
  await nextTick()
  heading.value?.focus()
})
onUnmounted(() => {
  observer?.disconnect()
  document.documentElement.style.scrollPaddingTop = ''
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
            <h1 ref="heading" tabindex="-1">{{ patient.fullName }}</h1>
            <PatientDetails :patient="patient" />
          </template>
          <h1 v-else-if="failed" ref="heading" tabindex="-1">This case file could not be opened.</h1>
        </div>
        <AppButton
          v-if="patient"
          variant="secondary"
          @click="router.push({ name: 'patient-edit', params: { id: patient.id } })"
        >
          Edit patient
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
        <section>
          <h2>Visits</h2>
          <EmptyState heading="No visits yet" body="Writing visits is not available in this version yet." />
        </section>
      </template>
    </main>
  </template>
</template>

<style scoped>
.patient-bar {
  position: sticky;
  top: 0;
  z-index: 1;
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
  padding: var(--space-xl) var(--space-lg);
}

section {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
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
