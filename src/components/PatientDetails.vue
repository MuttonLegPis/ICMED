<script setup lang="ts">
import { computed } from 'vue'
import type { Patient } from '../adapters/DataAdapter'
import { ageText, GENDER_LABELS } from '../patient'
import PatientCode from './PatientCode.vue'

const props = defineProps<{ patient: Patient }>()

// Everything after the code. A part with no value goes together with its separator.
const rest = computed(() => {
  const { gender, phone } = props.patient
  const label = Object.hasOwn(GENDER_LABELS, gender) ? GENDER_LABELS[gender] : gender
  return [ageText(props.patient), label, phone].filter(Boolean).join(' · ')
})
</script>

<template>
  <p>
    <PatientCode v-if="patient.patientCode" :patient="patient" />{{ patient.patientCode && rest ? ' · ' : '' }}{{ rest }}
  </p>
</template>

<style scoped>
p {
  color: var(--color-text-muted);
  overflow-wrap: anywhere;
}
</style>
