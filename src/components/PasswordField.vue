<script setup lang="ts">
import { ref, watch } from 'vue'
import TextField from './TextField.vue'

const props = defineProps<{
  label: string
  error?: string
  helper?: string
  disabled?: boolean
  autofocus?: boolean
}>()
const model = defineModel<string>({ default: '' })

const shown = ref(false)
// A screen clears the field after a failure; the retype must not show.
watch(model, (value) => {
  if (!value) shown.value = false
})
const capsLock = ref(false)
const field = ref<InstanceType<typeof TextField>>()
defineExpose({ focus: () => field.value?.focus() })

function detectCapsLock(event: KeyboardEvent) {
  // Autofill sends a plain Event, which has no getModifierState.
  capsLock.value = event.getModifierState?.('CapsLock') ?? false
}
</script>

<template>
  <TextField
    ref="field"
    v-bind="props"
    v-model="model"
    :helper="capsLock ? 'Caps Lock is on' : helper"
    :type="shown ? 'text' : 'password'"
    autocomplete="off"
    spellcheck="false"
    @keydown="detectCapsLock"
    @keyup="detectCapsLock"
  >
    <template #suffix>
      <button type="button" :disabled="disabled" @click="shown = !shown">{{ shown ? 'Hide' : 'Show' }}</button>
    </template>
  </TextField>
</template>

<style scoped>
button {
  position: absolute;
  top: var(--space-xs);
  bottom: var(--space-xs);
  right: var(--space-xs);
  padding: 0 var(--space-sm);
  border: 0;
  border-radius: var(--radius-control);
  background: none;
  color: var(--color-text-muted);
  font-weight: var(--label-weight);
  cursor: pointer;
}

button:disabled {
  opacity: var(--disabled-opacity);
  cursor: default;
}
</style>
