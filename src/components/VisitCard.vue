<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Visit } from '../adapters/DataAdapter'
import { formatIstDate } from '../ist-date'
import { plainText, sanitize } from '../rich-text'
import { UNIT_NAMES } from '../types/session'
import AppButton from './AppButton.vue'
import NotePreview from './NotePreview.vue'

const props = defineProps<{ visit: Visit; expanded: boolean; trashed: boolean }>()
defineEmits<{ toggle: []; edit: []; print: []; delete: [] }>()

const SECTIONS = { complain: 'Complain', treatment: 'Treatment', footnote: 'Footnote' } as const

const date = computed(() => formatIstDate(new Date(props.visit.visitDate)))
// The text of each box on one line, '' when it has none.
const text = computed(() => ({
  complain: plainText(sanitize(props.visit.complain)),
  treatment: plainText(sanitize(props.visit.treatment)),
  footnote: plainText(sanitize(props.visit.footnote)),
}))
const empty = computed(() => !Object.values(text.value).some(Boolean))

const header = ref<HTMLButtonElement>()
defineExpose({ focus: () => header.value!.focus() })
</script>

<template>
  <article class="card">
    <h3>
      <button ref="header" type="button" class="header" :aria-expanded="expanded" @click="$emit('toggle')">
        {{ date }}
        <span class="muted">{{ UNIT_NAMES[visit.clinicId] }}</span>
        <span class="muted toggle" aria-hidden="true">{{ expanded ? 'Hide' : 'Show' }}</span>
      </button>
    </h3>
    <div v-if="expanded" class="body">
      <template v-for="(label, key) in SECTIONS" :key="key">
        <div v-if="text[key]">
          <p class="label">{{ label }}</p>
          <div class="rich-text" v-html="sanitize(visit[key])" />
        </div>
      </template>
      <p v-if="empty" class="muted">No notes written</p>
      <div class="actions">
        <AppButton variant="secondary" :disabled="trashed" :aria-label="`Edit visit of ${date}`" @click="$emit('edit')">
          Edit
        </AppButton>
        <AppButton
          v-if="text.treatment"
          variant="secondary"
          :disabled="trashed"
          :aria-label="`Print visit of ${date}`"
          @mousedown.prevent
          @click="$emit('print')"
        >
          Print
        </AppButton>
        <AppButton
          class="delete"
          variant="secondary"
          :disabled="trashed"
          :aria-label="`Delete visit of ${date}`"
          @click="$emit('delete')"
        >
          Delete
        </AppButton>
      </div>
    </div>
    <div v-else class="body">
      <NotePreview :note="visit" />
    </div>
  </article>
</template>

<style scoped>
.card {
  border: var(--border-width) solid var(--color-border);
  border-radius: var(--radius-card);
}

h3 {
  margin: 0;
  font-size: var(--body-size);
  line-height: var(--body-line);
}

.header {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  width: 100%;
  padding: var(--space-md);
  border: 0;
  border-radius: var(--radius-card);
  background: none;
  font-weight: var(--label-weight);
  text-align: left;
  cursor: pointer;
}

.header:hover {
  background: var(--color-secondary);
}

.muted {
  color: var(--color-text-muted);
  font-weight: var(--body-weight);
}

.toggle {
  margin-left: auto;
}

.body {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  padding: 0 var(--space-md) var(--space-md);
}

.label {
  font-weight: var(--label-weight);
}

.actions {
  display: flex;
  gap: var(--space-sm);
}

/* Apart from the others, so that none is pressed for another. */
.delete {
  margin-left: auto;
}
</style>
