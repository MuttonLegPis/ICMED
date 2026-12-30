<script setup lang="ts">
import { computed } from 'vue'
import type { TrashNote } from '../adapters/DataAdapter'
import { plainText, sanitize } from '../rich-text'

// The start of a note, as on a collapsed card. A Visit is a TrashNote too.
const props = defineProps<{ note: TrashNote }>()

const LABELS = { complain: 'Complain', treatment: 'Treatment', footnote: 'Footnote' } as const

// The boxes with text, each on one line. Text only: a note from the other PC is never rendered.
const written = computed(() =>
  (Object.keys(LABELS) as (keyof TrashNote)[])
    .map((key) => ({ key, text: plainText(sanitize(props.note[key])) }))
    .filter((line) => line.text),
)
const previews = computed(() => written.value.filter((line) => line.key !== 'footnote'))
</script>

<template>
  <div class="preview">
    <p v-if="!written.length" class="muted">No notes written</p>
    <p v-else-if="!previews.length" class="muted">No complain or treatment written</p>
    <p v-for="{ key, text } in previews" :key="key" class="line"><span class="muted">{{ LABELS[key] }}:</span> {{ text }}</p>
  </div>
</template>

<style scoped>
.preview {
  display: flex;
  flex-direction: column;
  gap: var(--space-sm);
}

.line {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.muted {
  color: var(--color-text-muted);
}
</style>
