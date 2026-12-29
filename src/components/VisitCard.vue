<script setup lang="ts">
import type { Visit } from '../adapters/DataAdapter'
import { formatIstDate } from '../ist-date'
import { plainText, sanitize } from '../rich-text'
import { UNIT_NAMES } from '../types/session'

defineProps<{ visit: Visit }>()

const SECTIONS = { complain: 'Complain', treatment: 'Treatment', footnote: 'Footnote' } as const
</script>

<template>
  <article class="card">
    <h3>
      {{ formatIstDate(new Date(visit.visitDate)) }}
      <span class="muted">{{ UNIT_NAMES[visit.clinicId] }}</span>
    </h3>
    <template v-for="(label, key) in SECTIONS" :key="key">
      <div v-if="plainText(sanitize(visit[key]))">
        <p class="label">{{ label }}</p>
        <div class="rich-text" v-html="sanitize(visit[key])" />
      </div>
    </template>
  </article>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  padding: var(--space-md);
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
}

h3 {
  margin: 0;
  font-size: var(--body-size);
  font-weight: var(--label-weight);
  line-height: var(--body-line);
}

.muted {
  color: var(--color-text-muted);
  font-weight: var(--body-weight);
}

.label {
  font-weight: var(--label-weight);
}
</style>
