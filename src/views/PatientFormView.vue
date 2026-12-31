<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, onUnmounted, reactive, ref, useId, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import { AdapterError, useAdapter, type Patient, type PatientInput } from '../adapters/DataAdapter'
import { setBeforeClose } from '../before-close'
import AppButton from '../components/AppButton.vue'
import AppHeader from '../components/AppHeader.vue'
import DiscardDialog from '../components/DiscardDialog.vue'
import MatchPanel from '../components/MatchPanel.vue'
import PatientCode from '../components/PatientCode.vue'
import SegmentedControl from '../components/SegmentedControl.vue'
import TextField from '../components/TextField.vue'
import { homeAtTop } from '../home-state'
import { istToday } from '../ist-date'
import { EMPTY_NAME, INVALID_AGE, NO_GENDER, PATIENT_NOT_SAVED } from '../messages'
import { currentAge } from '../patient'
import { useSession } from '../session'
import { saving, useShortcut } from '../shortcuts'

const GENDERS = { male: 'Male', female: 'Female', other: 'Other' }

const adapter = useAdapter()
const router = useRouter()
const route = useRoute()
const { session } = useSession()
const unit = computed(() => (session.value?.kind === 'unlocked' ? session.value.clinicId : null))
// The patient being edited; null on New patient. One view serves both.
const id = route.name === 'patient-edit' ? String(route.params.id) : null
const patient = ref<Patient>()
const failed = ref(false)
const heading = ref<HTMLElement>()

const form = reactive({ name: '', gender: '', age: '', phone: '', address: '' })
const errors = reactive({ name: '', gender: '', age: '' })
const nameField = ref<InstanceType<typeof TextField>>()
const ageField = ref<InstanceType<typeof TextField>>()
const genderGroup = ref<{ focus(): void }>()
const matchPanel = ref<InstanceType<typeof MatchPanel>>()
const genderErrorId = useId()
const busy = ref(false)
const error = ref('')

// At once, so that no key gets in between the press and "Saving…".
watch(busy, (value) => (saving.value = value), { flush: 'sync' })
onUnmounted(() => (saving.value = false))

// A changed field may be right now; save() checks everything again.
for (const key of ['name', 'gender', 'age'] as const) {
  watch(
    () => form[key],
    () => (errors[key] = ''),
  )
}

// What the form opened with, to tell whether leaving would lose anything.
const opened = { ...form }
// Set when leaving needs no question: the patient was saved, or a match is being opened.
let done = false
// Set while the discard dialog waits for an answer.
const answer = ref<(leave: boolean) => void>()

const changed = () => Object.entries(opened).some(([key, value]) => form[key as keyof typeof opened] !== value)

function guard() {
  // A locked app must not be held on this screen.
  if (!changed() || done || session.value?.kind !== 'unlocked') return true
  // The window X can ask while Back still waits: that one stays here.
  leave(false)
  return new Promise<boolean>((resolve) => (answer.value = resolve))
}
onBeforeRouteLeave(guard)
onBeforeRouteUpdate(guard) // another patient is the same route with another id
// The window X is not a route change, so it asks the same question itself.
onMounted(() => setBeforeClose(async () => guard()))
onBeforeUnmount(() => {
  setBeforeClose(undefined)
  // A save can finish under the question: its answer must still come, or X would wait for ever.
  leave(false)
})

// The fields appear only once they are filled in, so blanks can never be saved over a patient.
onMounted(async () => {
  if (!id) return
  try {
    const found = await adapter.getPatient(id)
    const age = currentAge(found.age, found.ageRecordedOn, istToday())
    Object.assign(form, {
      name: found.fullName,
      gender: Object.hasOwn(GENDERS, found.gender) ? found.gender : '',
      age: age ? String(age.years) : '',
      phone: found.phone ?? '',
      address: found.address ?? '',
    })
    Object.assign(opened, form)
    patient.value = found
  } catch {
    failed.value = true
    await nextTick()
    heading.value?.focus()
  }
})

function back() {
  if (id && !failed.value) router.replace({ name: 'patient', params: { id } })
  else router.push({ name: 'home' })
}

function leave(yes: boolean) {
  answer.value?.(yes)
  answer.value = undefined
}

// The other unit may have changed the patient since the form opened: a field not touched here
// takes what is stored now. The age needs none of this, as keepAge leaves it alone.
async function takeUntouched(id: string, input: PatientInput) {
  let fresh: Patient
  try {
    fresh = await adapter.getPatient(id)
  } catch (e) {
    // shortcut: a patient moved to Trash meanwhile cannot be read, and the core still saves the
    // edit, so the form is written as it is; a partial update in the core would close this.
    if (e instanceof AdapterError && e.code === 'in_trash') return
    throw e
  }
  if (form.name === opened.name) input.fullName = fresh.fullName
  if (form.gender === opened.gender) input.gender = fresh.gender
  if (form.phone === opened.phone) input.phone = fresh.phone ?? ''
  if (form.address === opened.address) input.address = fresh.address ?? ''
}

// The messages only; the core checks everything again.
async function save() {
  if (busy.value) return
  const age = form.age.trim()
  // An age left as shown keeps the stored one and its date, so it is not checked either.
  const keepAge = id !== null && age === opened.age
  // White_Space is what Rust calls white space. trim() would let U+0085 through.
  errors.name = /\P{White_Space}/u.test(form.name) ? '' : EMPTY_NAME
  errors.gender = Object.hasOwn(GENDERS, form.gender) ? '' : NO_GENDER
  errors.age = keepAge || !age || (/^[0-9]+$/.test(age) && Number(age) <= 120) ? '' : INVALID_AGE
  error.value = ''

  if (errors.name || errors.gender || errors.age) {
    // So the message is linked to the field before focus reads it out.
    await nextTick()
    if (errors.name) nameField.value?.focus()
    else if (errors.gender) genderGroup.value?.focus()
    else ageField.value?.focus()
    return
  }

  busy.value = true
  const input = {
    fullName: form.name,
    gender: form.gender,
    age: age ? Number(age) : null,
    phone: form.phone,
    address: form.address,
  }
  let saved: string
  try {
    if (id) {
      // An unchanged form is not written: it may be older than the other unit's edit.
      if (changed()) {
        await takeUntouched(id, input)
        await adapter.updatePatient(id, input, keepAge)
      }
      saved = id
    } else {
      saved = await adapter.registerPatient(input)
    }
  } catch {
    error.value = PATIENT_NOT_SAVED
    busy.value = false
    // The field takes focus only once it is enabled again.
    await nextTick()
    nameField.value?.focus()
    return
  }
  // Outside the try: the patient exists now, so nothing may offer to save it again.
  done = true
  // Home shows the new patient from the top; an edit keeps the place.
  if (!id) homeAtTop()
  // Replace, so Back from the case file does not return to the filled form.
  await router.replace({ name: 'patient', params: { id: saved } })
}

// Ctrl+S is the Save button. An edit has one only once its fields are filled in.
useShortcut('save', () => {
  if (!id || patient.value) save()
})

function openMatch(patient: Patient) {
  done = true
  // Replace, so Back from the case file goes to Home.
  router.replace({ name: 'patient', params: { id: patient.id } })
}

// Browsers submit on Enter only from some controls, and not reliably from a radio.
function submitOnEnter(event: KeyboardEvent) {
  // Not from Address or a button, and not the Enter that ends input method composing.
  if (!(event.target instanceof HTMLInputElement) || event.isComposing) return
  event.preventDefault()
  save()
}
</script>

<template>
  <template v-if="unit">
    <AppHeader :clinic-id="unit" />
    <main>
      <AppButton variant="link" :disabled="busy" @click="back">
        {{ id && !failed ? 'Back to case file' : 'Back to patients' }}
      </AppButton>
      <h1 ref="heading" tabindex="-1">
        {{ failed ? 'This case file could not be opened.' : id ? 'Edit patient' : 'New patient' }}
      </h1>
      <!-- Text, not a field: an edit never changes the code. -->
      <p v-if="patient" class="code"><PatientCode :patient="patient" /></p>
      <div v-if="!id || patient" class="columns">
        <form novalidate @submit.prevent="save" @keydown.enter="submitOnEnter">
          <TextField
            ref="nameField"
            v-model="form.name"
            label="Name"
            :error="errors.name"
            :disabled="busy"
            autofocus
            autocomplete="off"
            spellcheck="false"
            maxlength="200"
          />
          <SegmentedControl
            ref="genderGroup"
            v-model="form.gender"
            :options="GENDERS"
            legend="Gender"
            :disabled="busy"
            :aria-describedby="errors.gender ? genderErrorId : undefined"
          >
            <p v-if="errors.gender" :id="genderErrorId" class="error gender-error">{{ errors.gender }}</p>
          </SegmentedControl>
          <TextField
            ref="ageField"
            v-model="form.age"
            label="Age (optional)"
            helper="Whole years. Enter 0 for a baby."
            :error="errors.age"
            :disabled="busy"
            type="text"
            inputmode="numeric"
            autocomplete="off"
          />
          <TextField
            v-model="form.phone"
            label="Mobile no. (optional)"
            :disabled="busy"
            inputmode="tel"
            autocomplete="off"
            maxlength="64"
          />
          <TextField
            v-model="form.address"
            label="Address (optional)"
            multiline
            :disabled="busy"
            autocomplete="off"
            spellcheck="false"
            maxlength="1000"
          />
          <!-- Hidden from screen readers: the panel's status line already announces it. -->
          <p v-if="matchPanel?.count" class="match-count" aria-hidden="true">{{ matchPanel.count }}</p>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <AppButton type="submit" :disabled="busy">
            {{ busy ? 'Saving…' : id ? 'Save changes' : 'Save patient' }}
          </AppButton>
        </form>
        <!-- After the form, so it never comes before "Save patient" in tab order. -->
        <MatchPanel
          v-if="!id"
          ref="matchPanel"
          class="matches"
          :name="form.name"
          :phone="form.phone"
          :disabled="busy"
          @open="openMatch"
        />
      </div>
    </main>
    <DiscardDialog v-if="answer" @answer="leave" />
  </template>
</template>

<style scoped>
main {
  max-width: var(--content-max-width);
  margin: 0 auto;
  padding: var(--space-xl) var(--space-lg);
}

h1 {
  margin: var(--space-md) 0 var(--space-lg);
  overflow-wrap: anywhere;
}

h1:has(+ .code) {
  margin-bottom: var(--space-xs);
}

.code {
  margin-bottom: var(--space-lg);
}

.columns {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-lg);
  container-type: inline-size;
}

.match-count {
  display: none;
}

/* The panel wraps below this: --card-width + --space-lg + --panel-min-width (conditions cannot read them). */
@container (width < 744px) {
  .match-count {
    display: block;
  }
}

form {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: var(--card-width);
  max-width: 100%;
}

.matches {
  flex: 1;
  min-width: var(--panel-min-width);
}

.error {
  color: var(--color-destructive);
}

.gender-error {
  margin-top: var(--space-sm);
}
</style>
