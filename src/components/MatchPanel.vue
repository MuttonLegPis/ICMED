<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useAdapter, type Patient, type PatientMatches } from '../adapters/DataAdapter'
import AppButton from './AppButton.vue'
import PatientDetails from './PatientDetails.vue'

const props = defineProps<{ name: string; phone: string; disabled?: boolean }>()
defineEmits<{ open: [patient: Patient] }>()

const adapter = useAdapter()
const results = ref<PatientMatches>()
const failed = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
// Rises with every change, so an answer for older text is ignored.
let latest = 0

watch([() => props.name, () => props.phone], ([name, phone]) => {
  clearTimeout(timer)
  const request = ++latest
  if (!name.trim() && !phone.trim()) {
    results.value = undefined
    failed.value = false
    return
  }
  timer = setTimeout(async () => {
    let found: PatientMatches | undefined
    try {
      found = await adapter.findPatientMatches(name, phone)
    } catch {
      // Shown below; saving does not depend on this check.
    }
    if (request !== latest) return
    results.value = found
    failed.value = !found
  }, 250)
})
onUnmounted(() => clearTimeout(timer))

const total = computed(() => {
  const found = results.value
  return found ? found.sameMobile.length + found.similarName.length + found.moreSimilar : 0
})
const count = computed(() =>
  total.value ? `${total.value} possible ${total.value === 1 ? 'match' : 'matches'}` : '',
)
// The form repeats the count above Save when this panel has wrapped below it.
defineExpose({ count })
const groups = computed(() =>
  [
    { title: 'Same mobile number', patients: results.value?.sameMobile ?? [] },
    { title: 'Similar name', patients: results.value?.similarName ?? [] },
  ].filter((group) => group.patients.length),
)
</script>

<template>
  <div>
    <!-- Always in the page and only its text changes, so screen readers announce it. -->
    <p class="count" role="status">{{ count }}</p>
    <div v-if="failed || total" class="panel">
      <p v-if="failed" role="alert">Could not check for existing patients. You can still save.</p>
      <template v-else>
        <h2>{{ total === 1 ? 'Possible existing patient' : 'Possible existing patients' }}</h2>
        <section v-for="group in groups" :key="group.title">
          <h3>{{ group.title }}</h3>
          <ul>
            <li v-for="patient in group.patients" :key="patient.id">
              <div class="who">
                <p class="name">{{ patient.fullName }}</p>
                <PatientDetails :patient="patient" />
              </div>
              <AppButton
                variant="secondary"
                :disabled="disabled"
                :aria-label="`Open file for ${[patient.fullName, patient.patientCode].filter(Boolean).join(', ')}`"
                @click="$emit('open', patient)"
              >
                Open file
              </AppButton>
            </li>
          </ul>
        </section>
        <p v-if="results?.moreSimilar">and {{ results.moreSimilar }} more with a similar name</p>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* Read out, not shown: the heading and rows already show it. */
.count {
  position: absolute;
  width: var(--border-width);
  height: var(--border-width);
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  padding: var(--space-md);
  background: var(--color-secondary);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
}

h3 {
  margin: 0 0 var(--space-sm);
  font-size: var(--body-size);
  font-weight: var(--label-weight);
}

ul {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
}

.who {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  min-width: 0;
}

.name {
  font-weight: var(--label-weight);
  overflow-wrap: anywhere;
}

button {
  flex-shrink: 0;
}
</style>
