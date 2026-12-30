<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { AdapterError, useAdapter } from '../adapters/DataAdapter'
import { EMPTY_PASSWORD, errorMessage } from '../messages'
import { useSession } from '../session'
import AppButton from './AppButton.vue'
import AppDialog from './AppDialog.vue'
import PasswordField from './PasswordField.vue'

// The dialog asks for one thing, so every credential failure reads the same.
const WRONG = ['invalid_credentials', 'wrong_password_offline', 'password_changed_offline']

defineProps<{ unit: string }>()
const emit = defineEmits<{ close: []; unlocked: [] }>()

const adapter = useAdapter()
const { setSession } = useSession()

const password = ref('')
const error = ref('')
const busy = ref(false)
const field = ref<InstanceType<typeof PasswordField>>()

function close() {
  if (!busy.value) emit('close')
}

async function submit() {
  if (busy.value) return
  error.value = ''
  if (!password.value) {
    error.value = EMPTY_PASSWORD
    field.value?.focus()
    return
  }
  busy.value = true
  try {
    setSession(await adapter.loginWithPassword(password.value))
    emit('unlocked')
  } catch (e) {
    password.value = ''
    const wrong = e instanceof AdapterError && WRONG.includes(e.code)
    error.value = errorMessage(wrong ? new AdapterError('wrong_password') : e)
    busy.value = false
    // The field takes focus only once it is enabled again.
    await nextTick()
    field.value?.focus()
  }
}
</script>

<template>
  <AppDialog title="Enter the password" @close="close">
    <p>Enter the {{ unit }} password to start syncing.</p>
    <form novalidate @submit.prevent="submit">
      <PasswordField ref="field" v-model="password" label="Password" :error="error" :disabled="busy" />
      <div class="actions">
        <AppButton variant="secondary" :disabled="busy" @click="close">Not now</AppButton>
        <AppButton type="submit" :disabled="busy">{{ busy ? 'Checking…' : 'Start syncing' }}</AppButton>
      </div>
    </form>
  </AppDialog>
</template>

<style scoped>
form {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-sm);
}
</style>
