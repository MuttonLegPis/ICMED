<script setup lang="ts">
import { ref } from 'vue'
import AppButton from './AppButton.vue'
import AppDialog from './AppDialog.vue'

// The one question before a delete. action does it; the dialog stays if that fails.
const props = defineProps<{ title: string; text: string; action: () => Promise<unknown> }>()
const emit = defineEmits<{ close: []; deleted: [] }>()

const busy = ref(false)
const failed = ref(false)

function cancel() {
  if (!busy.value) emit('close')
}

async function run() {
  if (busy.value) return
  busy.value = true
  failed.value = false
  try {
    await props.action()
  } catch {
    failed.value = true
    busy.value = false
    return
  }
  emit('deleted')
}
</script>

<template>
  <AppDialog :title="title" @close="cancel">
    <p>{{ text }}</p>
    <p v-if="failed" class="error" role="alert">Could not delete. Try again.</p>
    <!-- "Cancel" is first, so the dialog focuses it. -->
    <div class="actions">
      <AppButton variant="secondary" :disabled="busy" @click="cancel">Cancel</AppButton>
      <AppButton variant="destructive" :disabled="busy" @click="run">{{ busy ? 'Deleting…' : 'Delete' }}</AppButton>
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
