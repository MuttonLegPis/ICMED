<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useAdapter, type CaseFileRow, type SearchResults } from '../adapters/DataAdapter'
import { formatShortDate } from '../ist-date'
import { UNIT_NAMES, type ClinicId } from '../types/session'
import AppButton from './AppButton.vue'
import AppDialog from './AppDialog.vue'
import PatientCode from './PatientCode.vue'
import TextField from './TextField.vue'

const props = defineProps<{ clinicId: ClinicId }>()
const emit = defineEmits<{ open: [patient: CaseFileRow]; close: [] }>()

const NO_RESULT = 'No patient found. Check the spelling or the number.'

const adapter = useAdapter()
const text = ref('')
const results = ref<SearchResults>() // undefined while there is nothing to show
const failed = ref(false)
// The text the results belong to.
let answered = ''
let running = false
let enter = false // Enter was pressed before its answer was in
let shown = true

const example = computed(() => `${props.clinicId === 'vasna' ? 'VAS' : 'VAD'}-0012`)
const status = computed(() => {
  if (!results.value) return ''
  const n = results.value.patients.length + results.value.more
  return n ? `${n} ${n === 1 ? 'patient' : 'patients'} found` : NO_RESULT
})

function openFirst() {
  const first = results.value?.patients[0]
  if (first) emit('open', first)
}

// One request at a time: each waits for the database lock that autosave needs too.
async function search() {
  if (running) return // the loop below picks up the newer text
  running = true
  while (shown && answered !== text.value) {
    const asked = text.value
    let found: SearchResults | undefined
    let error = false
    if (asked.trim()) {
      try {
        found = await adapter.searchPatients(asked)
      } catch {
        error = true
      }
    }
    answered = asked
    if (!shown || asked !== text.value) continue // an answer for older text is ignored
    results.value = found
    failed.value = error
    if (enter) openFirst()
  }
  running = false
}

watch(text, () => {
  enter = false
  void search()
})
onUnmounted(() => (shown = false))

function pressEnter(event: KeyboardEvent) {
  if (event.isComposing) return
  if (answered === text.value) openFirst()
  else enter = true
}
</script>

<template>
  <AppDialog title="Find a patient" @close="emit('close')">
    <TextField
      v-model="text"
      label="Name, patient code or mobile number"
      :helper="`12 finds ${UNIT_NAMES[clinicId]} patient ${example}.`"
      :error="failed ? 'Could not search. Try again.' : undefined"
      announce
      autofocus
      autocomplete="off"
      spellcheck="false"
      maxlength="200"
      @keydown.enter.prevent="pressEnter"
    />
    <p v-if="results && !results.patients.length" class="muted">{{ NO_RESULT }}</p>
    <ul v-else-if="results">
      <li
        v-for="(patient, at) in results.patients"
        :key="patient.id"
        :class="{ highlighted: at === 0 }"
        @click="emit('open', patient)"
      >
        <p class="name">{{ patient.fullName }}</p>
        <p class="muted">
          <template v-if="patient.patientCode"><PatientCode :patient="patient" /> · </template
          >{{ patient.lastVisit ? `Last visit ${formatShortDate(new Date(patient.lastVisit))}` : 'No visits' }}
        </p>
      </li>
    </ul>
    <p v-if="results?.more" class="muted">{{ results.more }} more. Type more to narrow the list.</p>
    <!-- Always in the page and only its text changes, so screen readers announce it. -->
    <p class="visually-hidden" role="status">{{ status }}</p>
    <div class="actions">
      <AppButton variant="secondary" @click="emit('close')">Close</AppButton>
    </div>
  </AppDialog>
</template>

<style scoped>
ul {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  padding: var(--space-sm);
  border-left: var(--accent-line-width) solid transparent;
  overflow-wrap: anywhere;
  cursor: pointer;
}

.highlighted {
  background: var(--color-secondary);
  border-left-color: var(--color-accent);
}

.name {
  font-weight: var(--label-weight);
}

.muted {
  color: var(--color-text-muted);
}

.actions {
  display: flex;
  justify-content: flex-end;
}
</style>
