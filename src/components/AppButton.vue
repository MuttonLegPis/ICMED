<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'destructive' | 'link'
    type?: 'button' | 'submit'
    disabled?: boolean
  }>(),
  { variant: 'primary', type: 'button' },
)
</script>

<template>
  <button :type="type" :class="variant" :disabled="disabled"><slot /></button>
</template>

<style scoped>
button {
  height: var(--control-height);
  padding: 0 var(--space-md);
  border: var(--border-width) solid transparent;
  border-radius: var(--radius-control);
  font-weight: var(--label-weight);
  cursor: pointer;
}

button:disabled {
  opacity: var(--disabled-opacity);
  cursor: default;
}

.primary {
  background: var(--color-accent);
  color: var(--color-on-fill);
}

.primary:hover:not(:disabled),
.primary:active:not(:disabled) {
  background: var(--color-accent-hover);
}

.secondary {
  background: var(--color-dominant);
  border-color: var(--color-input-border);
}

.destructive {
  background: var(--color-destructive);
  color: var(--color-on-fill);
}

.link {
  height: auto;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-text-muted);
  font-weight: var(--body-weight);
  text-decoration: underline;
}
</style>
