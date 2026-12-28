<script setup lang="ts">
import { UNIT_NAMES, type ClinicId } from '../types/session'

defineProps<{ clinicId: ClinicId }>()
</script>

<template>
  <!-- The right side stays free for the sync indicator of a later phase. -->
  <header>
    <span class="unit">{{ UNIT_NAMES[clinicId] }} Unit</span>
  </header>
</template>

<style scoped>
header {
  display: flex;
  align-items: center;
  height: var(--header-height);
  padding: 0 var(--space-lg);
  background: var(--color-dominant);
  border-bottom: var(--accent-line-width) solid var(--color-accent);
}

.unit {
  color: var(--color-accent);
  font-weight: var(--label-weight);
}
</style>
