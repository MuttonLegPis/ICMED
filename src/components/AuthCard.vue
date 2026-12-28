<template>
  <div class="page">
    <div class="card"><slot /></div>
  </div>
</template>

<style scoped>
/* min-height, not height, so a short window scrolls instead of clipping the card. */
.page {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: var(--space-3xl) var(--space-md);
  background: var(--color-secondary);
}

.card {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: var(--card-width);
  max-width: 100%;
  padding: var(--space-xl);
  background: var(--color-dominant);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
}
</style>
