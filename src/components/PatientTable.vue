<script setup lang="ts">
import { ref } from 'vue'
import type { Patient } from '../adapters/DataAdapter'
import { ageText, GENDER_LABELS } from '../patient'
import PatientCode from './PatientCode.vue'

defineProps<{ patients: Patient[] }>()
const emit = defineEmits<{ open: [patient: Patient] }>()

const table = ref<HTMLTableElement>()
/** Focuses a patient's name without moving the page. */
function focus(id: string) {
  const names = [...(table.value?.querySelectorAll('button') ?? [])]
  names.find((name) => name.dataset.id === id)?.focus({ preventScroll: true })
}
defineExpose({ focus })
</script>

<template>
  <table ref="table">
    <thead>
      <tr>
        <th scope="col">Code</th>
        <th scope="col">Name</th>
        <th scope="col">Age</th>
        <th scope="col">Gender</th>
      </tr>
    </thead>
    <tbody>
      <!-- The click is on the row only: one from the name, mouse or keyboard, bubbles to it. -->
      <tr v-for="patient in patients" :key="patient.id" @click="emit('open', patient)">
        <td><PatientCode :patient="patient" /></td>
        <td class="name">
          <button type="button" :data-id="patient.id">{{ patient.fullName }}</button>
        </td>
        <td>{{ ageText(patient) }}</td>
        <td>{{ GENDER_LABELS[patient.gender] }}</td>
      </tr>
    </tbody>
  </table>
</template>

<style scoped>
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

tbody tr {
  height: var(--control-height);
  cursor: pointer;
}

tbody tr:hover {
  background: var(--color-secondary);
}

/* The name takes the room that is left, and is the only cell that wraps. */
.name {
  width: 100%;
  white-space: normal;
  overflow-wrap: anywhere;
}

button {
  padding: 0;
  background: none;
  border: 0;
  font-weight: var(--label-weight);
  text-align: left;
  cursor: pointer;
}

button:hover,
button:focus-visible {
  text-decoration: underline;
}
</style>
