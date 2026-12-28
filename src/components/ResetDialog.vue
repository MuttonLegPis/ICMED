<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { useAdapter } from '../adapters/DataAdapter'
import { errorMessage } from '../messages'
import { useSession } from '../session'
import AppButton from './AppButton.vue'
import AppDialog from './AppDialog.vue'
import PasswordField from './PasswordField.vue'
import TextField from './TextField.vue'

defineProps<{ unit: string }>()
const emit = defineEmits<{ close: [] }>()

const adapter = useAdapter()
const { setSession } = useSession()

const secret = ref('')
const confirmation = ref('')
const error = ref('')
const busy = ref(false)
const secretField = ref<InstanceType<typeof PasswordField>>()

function close() {
  if (!busy.value) emit('close')
}

async function reset() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    setSession(await adapter.resetPc(secret.value, confirmation.value))
  } catch (e) {
    secret.value = ''
    error.value = errorMessage(e)
    busy.value = false
    await nextTick()
    secretField.value?.focus()
  }
}
</script>

<template>
  <AppDialog title="Reset this PC?" @close="close">
    <p>
      This PC will no longer be set up for {{ unit }} and will return to first-time setup. The current records file is
      renamed and kept on this PC. Setting up again needs internet.
    </p>
    <!-- No form, so Enter in a field cannot reset the PC. -->
    <PasswordField ref="secretField" v-model="secret" label="Password or recovery code" :disabled="busy" />
    <TextField
      v-model="confirmation"
      label="Type RESET to confirm"
      :disabled="busy"
      autocomplete="off"
      spellcheck="false"
    />
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div class="actions">
      <AppButton variant="secondary" :disabled="busy" @click="close">Keep this PC</AppButton>
      <AppButton variant="destructive" :disabled="!secret || confirmation !== 'RESET' || busy" @click="reset">
        Reset this PC
      </AppButton>
    </div>
  </AppDialog>
</template>

<style scoped>
.error {
  color: var(--color-destructive);
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-sm);
}
</style>
