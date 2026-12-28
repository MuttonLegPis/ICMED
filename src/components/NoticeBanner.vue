<template>
  <div class="notice" role="status"><slot /></div>
</template>

<style scoped>
.notice {
  width: 100%;
  padding: var(--space-sm) var(--space-lg);
  background: var(--color-secondary);
  border-bottom: var(--border-width) solid var(--color-border);
}
</style>
