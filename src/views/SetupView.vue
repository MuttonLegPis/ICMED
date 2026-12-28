<script setup lang="ts">
import { nextTick, onUnmounted, ref, watch } from 'vue'
import { useAdapter } from '../adapters/DataAdapter'
import AppButton from '../components/AppButton.vue'
import AuthCard from '../components/AuthCard.vue'
import PasswordField from '../components/PasswordField.vue'
import TextField from '../components/TextField.vue'
import { formatIstDate } from '../ist-date'
import { EMPTY_PASSWORD, EMPTY_UNIT_ID, errorMessage } from '../messages'
import { useSession } from '../session'
import { UNIT_NAMES } from '../types/session'

const adapter = useAdapter()
const { setSession } = useSession()

const step = ref<'form' | 'downloading' | 'code'>('form')
const busy = ref(false)
const error = ref('')

// Tells keyboard and screen-reader users that the step changed.
const heading = ref<HTMLElement>()
watch(step, () => step.value !== 'form' && heading.value?.focus(), { flush: 'post' })

const unitId = ref('')
const password = ref('')
const unitIdError = ref('')
const passwordError = ref('')
const passwordField = ref<InstanceType<typeof PasswordField>>()

const rows = ref(0)
// Only ever in this component's state.
const code = ref('')
const unit = ref('')
const today = ref('')
const written = ref(false)

async function signIn() {
  if (busy.value) return
  const username = unitId.value.trim()
  unitIdError.value = username ? '' : EMPTY_UNIT_ID
  passwordError.value = password.value ? '' : EMPTY_PASSWORD
  error.value = ''
  if (!username || !password.value) return

  busy.value = true
  rows.value = 0
  try {
    const result = await adapter.beginSetup(username, password.value, (count) => {
      rows.value = count
      step.value = 'downloading'
    })
    password.value = ''
    code.value = result.recoveryCode
    unit.value = UNIT_NAMES[result.clinicId]
    today.value = formatIstDate()
    step.value = 'code'
    busy.value = false
  } catch (e) {
    password.value = ''
    error.value = errorMessage(e)
    step.value = 'form'
    busy.value = false
    // The field takes focus only once it is enabled again.
    await nextTick()
    passwordField.value?.focus()
  }
}

async function finish() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    setSession(await adapter.finishSetup())
  } catch (e) {
    error.value = errorMessage(e)
    busy.value = false
  }
}

const print = () => window.print()

onUnmounted(() => {
  code.value = ''
})
</script>

<template>
  <AuthCard>
    <template v-if="step === 'form'">
      <h1>Set up this PC</h1>
      <p>Enter the ID and password for this clinic. You need internet for this step only.</p>
      <p>Use this unit's login on one PC only. Two PCs with the same login can give two patients the same code.</p>
      <form novalidate @submit.prevent="signIn">
        <TextField
          v-model="unitId"
          label="Unit ID"
          :error="unitIdError"
          :disabled="busy"
          autofocus
          autocomplete="off"
          autocapitalize="none"
          spellcheck="false"
        />
        <PasswordField
          ref="passwordField"
          v-model="password"
          label="Password"
          :error="passwordError"
          :disabled="busy"
        />
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <AppButton type="submit" :disabled="busy">{{ busy ? 'Checking…' : 'Set up this PC' }}</AppButton>
      </form>
    </template>

    <template v-else-if="step === 'downloading'">
      <h1 ref="heading" tabindex="-1">Downloading records</h1>
      <div class="progress" role="progressbar" aria-label="Downloading records" />
      <p role="status">{{ rows }} records received. Keep the app open.</p>
    </template>

    <template v-else>
      <h1 ref="heading" tabindex="-1">Save your recovery code</h1>
      <p>
        This PC is set up for {{ unit }}. If you forget the password, this code opens the app. Write it down or print it,
        and keep it away from this PC. It will not be shown again.
      </p>
      <p class="code">{{ code }}</p>
      <AppButton variant="secondary" @click="print">Print code</AppButton>
      <label class="confirm">
        <input v-model="written" type="checkbox" />
        I have written down or printed the code
      </label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <AppButton :disabled="!written || busy" @click="finish">Finish setup</AppButton>

      <!-- On body, so print.css can hide the rest of the page. -->
      <Teleport to="body">
        <div class="print-sheet">
          <p>icmed recovery code</p>
          <p>{{ unit }} Unit</p>
          <p>{{ today }}</p>
          <p class="code">{{ code }}</p>
          <p>Keep this away from the clinic PC</p>
        </div>
      </Teleport>
    </template>
  </AuthCard>
</template>

<style scoped>
form {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.error {
  color: var(--color-destructive);
}

.code {
  padding: var(--space-md);
  background: var(--color-secondary);
  border-radius: var(--radius-control);
  font-family: var(--font-code);
  font-size: var(--display-size);
  font-weight: var(--display-weight);
  line-height: var(--display-line);
  text-align: center;
}

.confirm {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}

/* Indeterminate. base.css stops it under reduced motion, leaving the bar in place. */
.progress {
  height: var(--space-xs);
  overflow: hidden;
  background: var(--color-border);
}

.progress::after {
  content: '';
  display: block;
  width: 40%;
  height: 100%;
  background: var(--color-text-muted);
  animation: slide 1.5s linear infinite;
}

@keyframes slide {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(250%);
  }
}
</style>
