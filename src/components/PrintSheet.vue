<script lang="ts">
// Whether the question about the empty header was asked. In the module, so it lasts for the app run.
export const question = { asked: false }
</script>

<script setup lang="ts">
import { nextTick, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAdapter, type ClinicHeader, type Patient, type Visit } from '../adapters/DataAdapter'
import { formatIstDate } from '../ist-date'
import { plainText, sanitize } from '../rich-text'
import { useSession } from '../session'
import { searchOpen } from '../shortcuts'
import { UNIT_NAMES } from '../types/session'
import AppButton from './AppButton.vue'
import AppDialog from './AppDialog.vue'

const adapter = useAdapter()
const router = useRouter()
const { session } = useSession()

// What is on the sheet. It stays after window.print(), which is not counted on to block.
const page = ref<{ header: ClinicHeader; patient: Patient; visits: Visit[]; whole: boolean }>()

// The webview's context menu also prints, and by then the sheet may be out of date.
const clear = () => (page.value = undefined)
window.addEventListener('contextmenu', clear, true)
onUnmounted(() => window.removeEventListener('contextmenu', clear, true))

const MESSAGES = {
  visit: ['Nothing to print', 'This visit has no Treatment.'],
  file: ['Nothing to print', 'No visit in this case file has Treatment.'],
  failed: ['Could not print', 'Could not print. Try again.'],
} as const
const message = ref<keyof typeof MESSAGES>()

// Set while the question about the empty header is open.
const asking = ref<{ unit: string; reply: (print: boolean) => void }>()

let shown = true // false once the case file is left, when a late answer must do nothing
onUnmounted(() => (shown = false))

/** A dialog would lie under the search pop-up, so the pop-up gives way to it. */
async function clearSearch() {
  searchOpen.value = false
  await nextTick()
}

async function say(which: keyof typeof MESSAGES) {
  await clearSearch()
  message.value = which
}

const fail = () => void say('failed')

async function answer(print: boolean, settings = false) {
  const { reply } = asking.value!
  asking.value = undefined
  // The dialog gives the focus and the caret back first.
  await nextTick()
  if (settings) await router.push({ name: 'settings' })
  reply(print)
}

/** Ends when the print dialog was asked for, or is not wanted. visits: newest first. */
async function print(patient: Patient, visits: Visit[], whole: boolean) {
  const unit = session.value?.kind === 'unlocked' ? UNIT_NAMES[session.value.clinicId] : ''
  // Oldest first, and only what has a Treatment to show.
  const printed = visits.filter((v) => plainText(sanitize(v.treatment))).reverse()
  if (!printed.length) return say(whole ? 'file' : 'visit')
  let header: ClinicHeader
  try {
    header = await adapter.getClinicHeader()
  } catch {
    return say('failed')
  }
  if (!shown) return
  if (!Object.values(header).some(Boolean) && !question.asked) {
    question.asked = true
    await clearSearch()
    if (!(await new Promise<boolean>((reply) => (asking.value = { unit, reply })))) return
  }
  page.value = { header: { ...header, name: header.name || `${unit} Unit` }, patient, visits: printed, whole }
  await nextTick()
  if (shown) window.print()
}

const date = (visit: Visit) => formatIstDate(new Date(visit.visitDate))

defineExpose({ print, fail })
</script>

<template>
  <!-- On body, so print.css can hide the rest of the page. -->
  <Teleport to="body">
    <div v-if="page" class="print-sheet">
      <header>
        <p class="clinic">{{ page.header.name }}</p>
        <p v-if="page.header.address" class="address">{{ page.header.address }}</p>
        <p v-if="page.header.phone" class="phone">{{ page.header.phone }}</p>
      </header>
      <!-- A table, because the browser repeats its head on every page: the patient's name is on each. -->
      <table>
        <thead>
          <tr>
            <th>
              <div class="line">
                <span class="patient">{{ page.patient.fullName }}</span>
                <span v-if="!page.whole" class="date">{{ date(page.visits[0]) }}</span>
              </div>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <section v-for="visit in page.visits" :key="visit.id">
                <p v-if="page.whole" class="date">{{ date(visit) }}</p>
                <div class="rich-text" v-html="sanitize(visit.treatment)" />
              </section>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </Teleport>
  <AppDialog v-if="message" :title="MESSAGES[message][0]" @close="message = undefined">
    <p>{{ MESSAGES[message][1] }}</p>
    <div class="actions">
      <AppButton variant="secondary" @click="message = undefined">Close</AppButton>
    </div>
  </AppDialog>
  <AppDialog v-if="asking" title="No clinic header yet" @close="answer(false)">
    <p>
      The page will show only "{{ asking.unit }} Unit" at the top. Add the clinic name, address and phone in Settings, or
      print now.
    </p>
    <!-- "Open Settings" is first, so the dialog focuses it. -->
    <div class="actions">
      <AppButton @click="answer(false, true)">Open Settings</AppButton>
      <AppButton variant="secondary" @click="answer(true)">Print with unit name</AppButton>
      <AppButton variant="link" @click="answer(false)">Don't print</AppButton>
    </div>
  </AppDialog>
</template>

<style scoped>
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-sm);
}

/* The sheet. Hidden on screen by print.css. */
header {
  margin-bottom: var(--space-md);
  padding-bottom: var(--space-md);
  border-bottom: var(--border-width) solid var(--color-border);
  text-align: center;
  overflow-wrap: anywhere;
}

.clinic {
  font-size: var(--heading-size);
  font-weight: var(--heading-weight);
  line-height: var(--heading-line);
}

.address {
  white-space: pre-wrap;
}

table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  overflow-wrap: anywhere;
}

th,
td {
  padding: 0;
  font-weight: inherit;
  text-align: left;
}

th {
  padding-bottom: var(--space-md);
}

.line {
  display: flex;
  justify-content: space-between;
  gap: var(--space-md);
}

.patient,
.date {
  font-weight: var(--label-weight);
}

.line .date {
  flex-shrink: 0;
}

section + section {
  margin-top: var(--space-lg);
}

/* A date never ends a page. */
p.date {
  break-after: avoid;
}
</style>
