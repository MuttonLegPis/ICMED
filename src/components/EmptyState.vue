<script setup lang="ts">
defineProps<{ heading: string; body: string }>()
</script>

<template>
  <div class="empty">
    <h2>{{ heading }}</h2>
    <p>{{ body }}</p>
  </div>
</template>

<style scoped>
.empty {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
  padding: var(--space-2xl) var(--space-lg);
  background: var(--color-secondary);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
  text-align: center;
}
</style>
