<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useAdapter } from '../adapters/DataAdapter'
import AppButton from '../components/AppButton.vue'
import AuthCard from '../components/AuthCard.vue'
import PasswordField from '../components/PasswordField.vue'
import ResetDialog from '../components/ResetDialog.vue'
import TextField from '../components/TextField.vue'
import { EMPTY_PASSWORD, errorMessage } from '../messages'
import { useSession } from '../session'
import { UNIT_NAMES } from '../types/session'

const adapter = useAdapter()
const { session, setSession } = useSession()
const unit = computed(() => (session.value?.kind === 'locked' ? UNIT_NAMES[session.value.clinicId] : ''))

const mode = ref<'password' | 'recovery'>('password')
const password = ref('')
const code = ref('')
const error = ref('')
const busy = ref(false)
const resetting = ref(false)
// Whichever of the two fields is showing.
const field = ref<{ focus(): void }>()

function show(next: 'password' | 'recovery') {
  mode.value = next
  password.value = code.value = error.value = ''
}

async function submit() {
  if (busy.value) return
  const recovering = mode.value === 'recovery'
  error.value = ''
  if (!recovering && !password.value) {
    error.value = EMPTY_PASSWORD
    field.value?.focus()
    return
  }
  busy.value = true
  try {
    setSession(
      recovering
        ? await adapter.loginWithRecoveryCode(code.value)
        : await adapter.loginWithPassword(password.value),
    )
  } catch (e) {
    // A wrong recovery code stays, so it can be checked character by character.
    password.value = ''
    error.value = errorMessage(e)
    busy.value = false
    // The field takes focus only once it is enabled again.
    await nextTick()
    field.value?.focus()
  }
}
</script>

<template>
  <AuthCard>
    <template v-if="mode === 'password'">
      <h1 class="unit">{{ unit }} Unit</h1>
      <form novalidate @submit.prevent="submit">
        <PasswordField
          ref="field"
          v-model="password"
          label="Password"
          :error="error"
          :disabled="busy"
          autofocus
        />
        <AppButton type="submit" :disabled="busy">{{ busy ? 'Checking…' : `Log in to ${unit}` }}</AppButton>
      </form>
      <div class="links">
        <AppButton variant="link" :disabled="busy" @click="show('recovery')">Forgot password?</AppButton>
        <AppButton variant="link" :disabled="busy" @click="resetting = true">Reset this PC</AppButton>
      </div>
    </template>

    <template v-else>
      <h1>Enter recovery code</h1>
      <p>The code opens the app for this session only. Your password does not change.</p>
      <form novalidate @submit.prevent="submit">
        <TextField
          ref="field"
          v-model="code"
          label="Recovery code"
          :error="error"
          :disabled="busy"
          autofocus
          autocomplete="off"
          spellcheck="false"
          style="text-transform: uppercase"
        />
        <AppButton type="submit" :disabled="busy">{{ busy ? 'Checking…' : 'Open with code' }}</AppButton>
      </form>
      <div class="links">
        <AppButton variant="link" :disabled="busy" @click="show('password')">Back to password</AppButton>
      </div>
    </template>
  </AuthCard>

  <ResetDialog v-if="resetting" :unit="unit" @close="resetting = false" />
</template>

<style scoped>
form {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.unit {
  color: var(--color-accent);
}

.links {
  display: flex;
  justify-content: space-between;
  gap: var(--space-md);
}
</style>
