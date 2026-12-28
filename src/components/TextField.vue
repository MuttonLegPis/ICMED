<script setup lang="ts">
import { computed, onMounted, ref, useId } from 'vue'

// Attributes such as type and name belong to the input, not the wrapper.
defineOptions({ inheritAttrs: false })
const props = defineProps<{
  label: string
  error?: string
  helper?: string
  disabled?: boolean
  autofocus?: boolean
}>()
const model = defineModel<string>({ default: '' })

const id = useId()
const input = ref<HTMLInputElement>()
const describedBy = computed(
  () => [props.error && `${id}-error`, props.helper && `${id}-helper`].filter(Boolean).join(' ') || undefined,
)

const focus = () => input.value?.focus()
defineExpose({ focus })
// The autofocus attribute only works on page load, not on a screen shown later.
onMounted(() => {
  if (props.autofocus) focus()
})
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <div class="control">
      <input
        v-bind="$attrs"
        :id="id"
        ref="input"
        v-model="model"
        :disabled="disabled"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
      />
      <slot name="suffix" />
    </div>
    <p v-if="error" :id="`${id}-error`" class="error">{{ error }}</p>
    <p v-if="helper" :id="`${id}-helper`" class="helper">{{ helper }}</p>
  </div>
</template>

<style scoped>
.field {
  display: flex;
  flex-direction: column;
}

label {
  margin-bottom: var(--space-xs);
  font-weight: var(--label-weight);
}

.control {
  position: relative;
  display: flex;
}

input {
  width: 100%;
  height: var(--control-height);
  padding: 0 var(--space-sm);
  background: var(--color-dominant);
  border: var(--border-width) solid var(--color-input-border);
  border-radius: var(--radius-control);
}

/* Room for a suffix button. */
.control:has(button) input {
  padding-right: var(--space-3xl);
}

input[aria-invalid='true'] {
  border-color: var(--color-destructive);
}

input:disabled {
  opacity: var(--disabled-opacity);
}

.error,
.helper {
  margin-top: var(--space-sm);
}

.error {
  color: var(--color-destructive);
}

.helper {
  color: var(--color-text-muted);
}
</style>
