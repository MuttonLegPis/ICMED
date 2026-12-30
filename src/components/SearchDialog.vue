<script setup lang="ts">
import { computed, onUnmounted, ref, useId, watch } from 'vue'
import { useAdapter, type CaseFileRow, type Patient, type SearchResults } from '../adapters/DataAdapter'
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
const rows = computed(() => results.value?.patients ?? [])
const at = ref(0) // the highlighted row
const listId = useId()
const optionId = (patient: Patient) => `${listId}-${patient.id}`
// The text that the results, or the failure, belong to.
let answered: string | undefined = ''
let running = false
let enter = false // Enter was pressed before its answer was in
let shown = true

const example = computed(() => `${props.clinicId === 'vasna' ? 'VAS' : 'VAD'}-0012`)
const status = computed(() => {
  if (!results.value) return ''
  const n = results.value.patients.length + results.value.more
  return n ? `${n} ${n === 1 ? 'patient' : 'patients'} found` : NO_RESULT
})

const field = ref<InstanceType<typeof TextField>>()
// For a second Ctrl+K.
defineExpose({ select: () => field.value?.select() })

function show(asked: string, found?: SearchResults, error = false) {
  answered = asked
  results.value = found
  failed.value = error
  at.value = 0
}

function openHighlighted() {
  const patient = rows.value[at.value]
  if (patient) emit('open', patient)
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
    if (!shown || asked !== text.value) continue // an answer for older text is ignored
    show(asked, found, error)
    if (enter) openHighlighted()
  }
  running = false
}

watch(text, (now) => {
  enter = false
  if (!now.trim()) show(now) // at once, without waiting for the answer in flight
  else if (failed.value) answered = undefined // so a failed text is asked again
  void search()
})

// AppDialog gives the focus back, but not the caret in a note box. Read before the field takes focus.
// An input keeps its own selection, which a range of the document would take away.
const selection = getSelection()!
const range =
  document.activeElement?.closest('[contenteditable]') && selection.rangeCount
    ? selection.getRangeAt(0).cloneRange()
    : undefined
// A live range moves to the parent when its node is removed, so the nodes are kept apart.
const ends = range ? [range.startContainer, range.endContainer] : []

onUnmounted(() => {
  shown = false
  // AppDialog is a child, so it has given the focus back by now.
  if (range && ends.every((node) => node.isConnected)) {
    selection.removeAllRanges()
    selection.addRange(range)
  }
})

function move(event: KeyboardEvent, by: number) {
  if (event.isComposing) return
  event.preventDefault()
  at.value = Math.max(0, Math.min(rows.value.length - 1, at.value + by))
  // Six long names may not fit a short window, and Enter must not open a row out of sight.
  const patient = rows.value[at.value]
  if (patient) document.getElementById(optionId(patient))?.scrollIntoView({ block: 'nearest' })
}

function pressEnter(event: KeyboardEvent) {
  if (event.isComposing) return
  event.preventDefault()
  if (answered === text.value) openHighlighted()
  else enter = true
}
</script>

<template>
  <AppDialog title="Find a patient" top @close="emit('close')">
    <TextField
      ref="field"
      v-model="text"
      label="Name, patient code or mobile number"
      :helper="`12 finds ${UNIT_NAMES[clinicId]} patient ${example}.`"
      :error="failed ? 'Could not search. Try again.' : undefined"
      announce
      autofocus
      autocomplete="off"
      spellcheck="false"
      maxlength="200"
      role="combobox"
      aria-autocomplete="list"
      :aria-expanded="rows.length > 0"
      :aria-controls="listId"
      :aria-activedescendant="rows[at] && optionId(rows[at])"
      @keydown.down="move($event, 1)"
      @keydown.up="move($event, -1)"
      @keydown.enter="pressEnter"
    />
    <p v-if="results && !rows.length" class="muted">{{ NO_RESULT }}</p>
    <!-- Always in the page, so that aria-controls names it. -->
    <ul v-show="rows.length" :id="listId" role="listbox" aria-label="Patients">
      <!-- Not buttons, and a press keeps the focus in the field. -->
      <li
        v-for="(patient, index) in rows"
        :id="optionId(patient)"
        :key="patient.id"
        role="option"
        :aria-selected="index === at"
        :class="{ highlighted: index === at }"
        @mousedown.prevent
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
  margin-bottom: var(--space-xs);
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
