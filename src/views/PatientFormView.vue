<script setup lang="ts">
import { computed, nextTick, reactive, ref, useId } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { useAdapter, type Patient } from '../adapters/DataAdapter'
import AppButton from '../components/AppButton.vue'
import AppDialog from '../components/AppDialog.vue'
import AppHeader from '../components/AppHeader.vue'
import MatchPanel from '../components/MatchPanel.vue'
import TextField from '../components/TextField.vue'
import { EMPTY_NAME, INVALID_AGE, NO_GENDER, PATIENT_NOT_SAVED } from '../messages'
import { useSession } from '../session'

const GENDERS = { male: 'Male', female: 'Female', other: 'Other' }

const adapter = useAdapter()
const router = useRouter()
const { session } = useSession()
const unit = computed(() => (session.value?.kind === 'unlocked' ? session.value.clinicId : null))

const form = reactive({ name: '', gender: '', age: '', phone: '', address: '' })
const errors = reactive({ name: '', gender: '', age: '' })
const nameField = ref<InstanceType<typeof TextField>>()
const ageField = ref<InstanceType<typeof TextField>>()
const genderGroup = ref<HTMLFieldSetElement>()
const genderErrorId = useId()
const busy = ref(false)
const error = ref('')

// What the form opened with, to tell whether leaving would lose anything.
const opened = { ...form }
// Set when leaving needs no question: the patient was saved, or a match is being opened.
let done = false
// Set while the discard dialog waits for an answer.
const answer = ref<(leave: boolean) => void>()

onBeforeRouteLeave(() => {
  const changed = Object.entries(opened).some(([key, value]) => form[key as keyof typeof opened] !== value)
  // A locked app must not be held on this screen.
  if (!changed || done || session.value?.kind !== 'unlocked') return true
  return new Promise<boolean>((resolve) => (answer.value = resolve))
})

function leave(yes: boolean) {
  answer.value?.(yes)
  answer.value = undefined
}

// The messages only; the core checks everything again.
async function save() {
  if (busy.value) return
  const age = form.age.trim()
  // White_Space is what Rust calls white space. trim() would let U+0085 through.
  errors.name = /\P{White_Space}/u.test(form.name) ? '' : EMPTY_NAME
  errors.gender = Object.hasOwn(GENDERS, form.gender) ? '' : NO_GENDER
  errors.age = !age || (/^[0-9]+$/.test(age) && Number(age) <= 120) ? '' : INVALID_AGE
  error.value = ''

  if (errors.name || errors.gender || errors.age) {
    // So the message is linked to the field before focus reads it out.
    await nextTick()
    if (errors.name) nameField.value?.focus()
    else if (errors.gender) genderGroup.value?.querySelector('input')?.focus()
    else ageField.value?.focus()
    return
  }

  busy.value = true
  let id: string
  try {
    id = await adapter.registerPatient({
      fullName: form.name,
      gender: form.gender,
      age: age ? Number(age) : null,
      phone: form.phone,
      address: form.address,
    })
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
  // Replace, so Back from the case file does not return to the filled form.
  await router.replace({ name: 'patient', params: { id } })
}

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
      <AppButton variant="link" :disabled="busy" @click="router.push({ name: 'home' })">Back to patients</AppButton>
      <h1>New patient</h1>
      <div class="columns">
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
          <fieldset ref="genderGroup" :disabled="busy" :aria-describedby="errors.gender ? genderErrorId : undefined">
            <legend>Gender</legend>
            <div class="genders">
              <label v-for="(text, value) in GENDERS" :key="value">
                <input v-model="form.gender" type="radio" name="gender" :value="value" />
                <span>{{ text }}</span>
              </label>
            </div>
            <p v-if="errors.gender" :id="genderErrorId" class="error gender-error">{{ errors.gender }}</p>
          </fieldset>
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
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <AppButton type="submit" :disabled="busy">{{ busy ? 'Saving…' : 'Save patient' }}</AppButton>
        </form>
        <!-- After the form, so it never comes before "Save patient" in tab order. -->
        <MatchPanel class="matches" :name="form.name" :phone="form.phone" :disabled="busy" @open="openMatch" />
      </div>
    </main>
    <AppDialog v-if="answer" title="Discard what you typed?" @close="leave(false)">
      <!-- "Keep editing" is first, so the dialog focuses it. -->
      <div class="actions">
        <AppButton variant="secondary" @click="leave(false)">Keep editing</AppButton>
        <AppButton @click="leave(true)">Discard</AppButton>
      </div>
    </AppDialog>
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
}

.columns {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-lg);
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

fieldset {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

legend {
  margin-bottom: var(--space-xs);
  padding: 0;
  font-weight: var(--label-weight);
}

.genders {
  display: flex;
}

.genders label {
  position: relative;
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  height: var(--control-height);
  border: var(--border-width) solid var(--color-input-border);
  font-weight: var(--label-weight);
  cursor: pointer;
}

.genders label + label {
  border-left: 0;
}

.genders label:first-child {
  border-radius: var(--radius-control) 0 0 var(--radius-control);
}

.genders label:last-child {
  border-radius: 0 var(--radius-control) var(--radius-control) 0;
}

/* Hidden from sight, still focusable and operated by the arrow keys. */
.genders input {
  position: absolute;
  margin: 0;
  opacity: 0;
  pointer-events: none;
}

.genders label:has(:checked) {
  background: var(--color-secondary);
}

/* An overlay, so the text does not move and forced colours still show it. */
.genders label:has(:checked)::after {
  content: '';
  position: absolute;
  inset: calc(-1 * var(--border-width));
  border: var(--accent-line-width) solid var(--color-accent);
  border-radius: inherit;
}

.genders label:has(:focus-visible) {
  z-index: 1;
  outline: var(--focus-width) solid var(--color-accent);
  outline-offset: var(--focus-offset);
}

fieldset:disabled label {
  opacity: var(--disabled-opacity);
  cursor: default;
}

.error {
  color: var(--color-destructive);
}

.gender-error {
  margin-top: var(--space-sm);
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-sm);
}
</style>
