<script setup lang="ts">
import { ref } from 'vue'
import type { CaseFileRow, CaseFileSort, Patient, TodayRow } from '../adapters/DataAdapter'
import { formatIstTime, formatShortDate } from '../ist-date'
import { ageText, GENDER_LABELS } from '../patient'
import { plainText, sanitize } from '../rich-text'
import { UNIT_NAMES, type ClinicId } from '../types/session'
import PatientCode from './PatientCode.vue'

const COLUMNS: Record<CaseFileSort, string> = { name: 'Name', code: 'Code', lastVisit: 'Last visit', unit: 'Unit' }

// `today` picks the columns of Today's visits; `bothUnits` adds the Unit one there.
defineProps<{
  patients: (CaseFileRow | TodayRow)[]
  today: boolean
  bothUnits: boolean
  sort: CaseFileSort
  descending: boolean
  openedId?: string
}>()
const emit = defineEmits<{ open: [patient: Patient]; sort: [column: CaseFileSort] }>()

// Always in the same order, whichever unit saw the patient last.
const unitNames = (units: ClinicId[]) =>
  (Object.keys(UNIT_NAMES) as ClinicId[])
    .filter((unit) => units.includes(unit))
    .map((unit) => UNIT_NAMES[unit])
    .join(', ')

const date = (text: string) => formatShortDate(new Date(text))

const table = ref<HTMLTableElement>()
const name = (id: string) =>
  [...(table.value?.querySelectorAll('button') ?? [])].find((button) => button.dataset.id === id)
/** Focuses a patient's name without moving the page. */
const focus = (id: string) => name(id)?.focus({ preventScroll: true })
const row = (id: string) => name(id)?.closest('tr')
defineExpose({ focus, row })
</script>

<template>
  <table ref="table" :class="{ today }">
    <thead>
      <tr v-if="today">
        <th scope="col">Time</th>
        <th scope="col">Code</th>
        <th scope="col">Name</th>
        <th scope="col">Age</th>
        <th scope="col">Gender</th>
        <th v-if="bothUnits" scope="col">Unit</th>
        <th scope="col">Treatment</th>
      </tr>
      <tr v-else>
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
      <tr
        v-for="patient in patients"
        :key="patient.id"
        :class="{ opened: patient.id === openedId }"
        @click="emit('open', patient)"
      >
        <template v-if="'visitDate' in patient">
          <td>{{ formatIstTime(new Date(patient.visitDate)) }}</td>
          <td><PatientCode :patient="patient" /></td>
          <td class="name">
            <button type="button" :data-id="patient.id">{{ patient.fullName }}</button>
            <span v-if="patient.visitCount > 1" class="count muted">{{ patient.visitCount }} visits</span>
          </td>
          <td>{{ ageText(patient) }}</td>
          <td>{{ GENDER_LABELS[patient.gender] }}</td>
          <td v-if="bothUnits">{{ unitNames(patient.units) }}</td>
          <!-- Text only: a note from the other unit is never run or rendered. -->
          <td class="treatment">{{ plainText(sanitize(patient.treatment)) }}</td>
        </template>
        <template v-else>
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
        </template>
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

tbody tr:hover,
tbody tr.opened {
  background: var(--color-secondary);
}

/* The bar on the cell: a row's own shadow is not drawn where borders collapse. */
tr.opened td:first-child {
  box-shadow: inset var(--accent-line-width) 0 var(--color-accent);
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

/* Today: the name and the treatment share the room that is left, and only the treatment is cut. */
.today .name {
  width: 30%;
}

.treatment {
  width: 70%;
  max-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.count {
  margin-left: var(--space-sm);
  white-space: nowrap;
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
