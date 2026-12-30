<script setup lang="ts">
import AppButton from './AppButton.vue'

defineProps<{ failed: boolean }>()
defineEmits<{ refresh: [] }>()
</script>

<template>
  <div class="notice" role="status">
    <span :class="failed ? 'failed' : 'muted'">
      {{ failed ? 'Could not refresh. Try again.' : 'Changes from the other unit' }}
    </span>
    <AppButton variant="secondary" @click="$emit('refresh')">Refresh</AppButton>
  </div>
</template>

<style scoped>
.notice {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--space-sm);
  white-space: nowrap;
}

.muted {
  color: var(--color-text-muted);
}

.failed {
  color: var(--color-destructive);
}
</style>
