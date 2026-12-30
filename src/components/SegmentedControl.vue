<script setup lang="ts" generic="T extends string">
import { ref, useId } from 'vue'

defineProps<{ options: Record<T, string>; legend: string; hideLegend?: boolean }>()
const model = defineModel<T>({ required: true })
const name = useId()
const group = ref<HTMLFieldSetElement>()
/** Focuses the first button. */
defineExpose({ focus: () => group.value?.querySelector('input')?.focus() })
</script>

<template>
  <fieldset ref="group">
    <legend :class="{ 'visually-hidden': hideLegend }">{{ legend }}</legend>
    <div class="options">
      <label v-for="(text, value) in options" :key="value">
        <input v-model="model" type="radio" :name="name" :value="value" />
        <span>{{ text }}</span>
      </label>
    </div>
    <slot />
  </fieldset>
</template>

<style scoped>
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

.options {
  display: flex;
}

.options label {
  position: relative;
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  height: var(--control-height);
  /* Room for the text where the control is only as wide as its buttons. */
  padding: 0 var(--space-md);
  border: var(--border-width) solid var(--color-input-border);
  font-weight: var(--label-weight);
  cursor: pointer;
}

.options label + label {
  border-left: 0;
}

.options label:first-child {
  border-radius: var(--radius-control) 0 0 var(--radius-control);
}

.options label:last-child {
  border-radius: 0 var(--radius-control) var(--radius-control) 0;
}

/* Hidden from sight, still focusable and operated by the arrow keys. */
.options input {
  position: absolute;
  margin: 0;
  opacity: 0;
  pointer-events: none;
}

.options label:has(:checked) {
  background: var(--color-secondary);
}

/* An overlay, so the text does not move and forced colours still show it. */
.options label:has(:checked)::after {
  content: '';
  position: absolute;
  inset: calc(-1 * var(--border-width));
  border: var(--accent-line-width) solid var(--color-accent);
  border-radius: inherit;
}

.options label:has(:focus-visible) {
  z-index: 1;
  outline: var(--focus-width) solid var(--color-accent);
  outline-offset: var(--focus-offset);
}

fieldset:disabled label {
  opacity: var(--disabled-opacity);
  cursor: default;
}
</style>
