<script setup lang="ts">
import { ref } from 'vue'
import type { CaseFileRow, CaseFileSort } from '../adapters/DataAdapter'
import { formatShortDate } from '../ist-date'
import { UNIT_NAMES } from '../types/session'
import PatientCode from './PatientCode.vue'

const COLUMNS: Record<CaseFileSort, string> = { name: 'Name', code: 'Code', lastVisit: 'Last visit', unit: 'Unit' }

defineProps<{ patients: CaseFileRow[]; sort: CaseFileSort; descending: boolean }>()
const emit = defineEmits<{ open: [patient: CaseFileRow]; sort: [column: CaseFileSort] }>()

const date = (text: string) => formatShortDate(new Date(text))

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
        <th
          v-for="(label, column) in COLUMNS"
          :key="column"
          scope="col"
          :class="column"
          :aria-sort="column === sort ? (descending ? 'descending' : 'ascending') : undefined"
        >
          <button type="button" @click="emit('sort', column)">
            {{ label }}<span v-if="column === sort" class="arrow" aria-hidden="true">{{ descending ? '▼' : '▲' }}</span>
          </button>
        </th>
      </tr>
    </thead>
    <tbody>
      <!-- The click is on the row only: one from the name, mouse or keyboard, bubbles to it. -->
      <tr v-for="patient in patients" :key="patient.id" @click="emit('open', patient)">
        <td class="name">
          <button type="button" :data-id="patient.id">{{ patient.fullName }}</button>
        </td>
        <td><PatientCode :patient="patient" /></td>
        <td>
          <template v-if="patient.lastVisit">{{ date(patient.lastVisit) }}</template>
          <span v-else class="muted">
            {{ patient.openedDate ? `No visits (registered ${date(patient.openedDate)})` : 'No visits' }}
          </span>
        </td>
        <td>{{ UNIT_NAMES[patient.clinicId] }}</td>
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
  padding-block: 0;
  color: var(--color-text-muted);
  font-weight: var(--label-weight);
}

th button {
  height: var(--control-height);
}

.arrow {
  margin-left: var(--space-sm);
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

.muted {
  color: var(--color-text-muted);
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
