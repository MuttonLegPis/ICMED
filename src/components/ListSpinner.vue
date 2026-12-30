<script setup lang="ts">
defineProps<{ label: string }>()
</script>

<template>
  <div class="loading" role="status">
    <span class="ring" aria-hidden="true" />
    <span class="text visually-hidden">{{ label }}</span>
  </div>
</template>

<style scoped>
.loading {
  display: flex;
  justify-content: center;
}

.ring {
  width: var(--body-line);
  height: var(--body-line);
  border: var(--accent-line-width) solid var(--color-border);
  border-top-color: var(--color-accent);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(1turn);
  }
}

/* The words instead of a ring that would have to turn. */
@media (prefers-reduced-motion: reduce) {
  .ring {
    display: none;
  }

  .loading .text {
    position: static;
    width: auto;
    height: auto;
    overflow: visible;
    clip-path: none;
  }
}
</style>
