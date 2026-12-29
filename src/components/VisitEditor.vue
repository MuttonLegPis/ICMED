<script setup lang="ts">
import { onMounted, ref, useId } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { useAdapter, type Visit } from '../adapters/DataAdapter'
import { formatIstDate, istToday } from '../ist-date'
import { VISIT_NOT_SAVED } from '../messages'
import { plainText, sanitize } from '../rich-text'
import { useSession } from '../session'
import { UNIT_NAMES } from '../types/session'
import AppButton from './AppButton.vue'

const props = defineProps<{ patientId: string; visit: Visit; isNew: boolean }>()
const emit = defineEmits<{ saved: [visit: Visit]; done: [] }>()

const BOXES = { complain: 'Complain', treatment: 'Treatment', footnote: 'Footnote' } as const
type Box = keyof typeof BOXES
const KEYS = Object.keys(BOXES) as Box[]

const adapter = useAdapter()
const { session } = useSession()
const id = useId()

// Sanitized, and '' when there is no text, so formatting alone stores nothing.
const clean = (html: string) => {
  const safe = sanitize(html)
  return plainText(safe) ? safe : ''
}
const cleaned = (text: Record<'date' | Box, string>) => ({
  date: text.date,
  complain: clean(text.complain),
  treatment: clean(text.treatment),
  footnote: clean(text.footnote),
})

// Filled from the boxes as they are typed in. Saving reads this, never the page.
const draft = {
  date: istToday(new Date(props.visit.visitDate)),
  complain: props.visit.complain,
  treatment: props.visit.treatment,
  footnote: props.visit.footnote,
}
let written = cleaned(draft)
let stored = !props.isNew

const status = ref<'' | 'saving' | 'saved' | 'failed'>('')
const failed = ref(false)
const STATUS = { '': '', saving: 'Saving…', saved: 'Saved', failed: 'Not saved' }

let timer: ReturnType<typeof setTimeout> | undefined
let queue: Promise<boolean> = Promise.resolve(true)

async function write() {
  try {
    const next = cleaned(draft)
    const changed = next.date !== written.date || KEYS.some((key) => next[key] !== written[key])
    // An untouched new visit is never stored.
    if (changed && (stored || KEYS.some((key) => next[key]))) {
      const saved = await adapter.saveVisit({ id: props.visit.id, patientId: props.patientId, ...next })
      written = next
      stored = true
      emit('saved', saved)
    }
    failed.value = false
    // A timer means a newer change is still waiting.
    if (!timer && status.value) status.value = stored ? 'saved' : ''
    return true
  } catch {
    failed.value = true
    status.value = 'failed'
    return false
  }
}

// One write at a time. write() catches everything, so the chain never breaks.
function save() {
  clearTimeout(timer)
  timer = undefined
  return (queue = queue.then(write))
}

/** True when nothing is left unwritten. */
async function flush() {
  let ok = await save()
  while (ok && timer) ok = await save()
  return ok
}

const boxes: Partial<Record<Box, HTMLElement>> = {}

function input(key: Box) {
  draft[key] = boxes[key]!.innerHTML
  status.value = 'saving'
  timer ??= setTimeout(save, 1000) // never restarted: a maximum wait, not a debounce
}

/** Puts the caret at the end of Complain. */
function focus() {
  const box = boxes.complain!
  box.focus()
  getSelection()?.selectAllChildren(box)
  getSelection()?.collapseToEnd()
}

// Set once: binding the content would move the caret on every key.
onMounted(() => {
  for (const key of KEYS) boxes[key]!.innerHTML = sanitize(props.visit[key])
})
// A locked app must not be held on this screen.
onBeforeRouteLeave(() => session.value?.kind !== 'unlocked' || flush())

defineExpose({ flush, focus })
</script>

<template>
  <article class="card">
    <h3>
      {{ formatIstDate(new Date(visit.visitDate)) }}
      <span class="muted">{{ UNIT_NAMES[visit.clinicId] }}</span>
    </h3>
    <div class="row">
      <span class="status muted" :class="{ failed: status === 'failed' }">{{ STATUS[status] }}</span>
      <AppButton variant="secondary" @click="emit('done')">Done</AppButton>
    </div>
    <p v-if="failed" class="failed" role="alert">{{ VISIT_NOT_SAVED }}</p>
    <div v-for="(label, key) in BOXES" :key="key" class="field">
      <div :id="`${id}-${key}`" class="label">{{ label }}</div>
      <div
        :ref="(el) => (boxes[key] = el as HTMLElement)"
        class="box rich-text"
        contenteditable="true"
        role="textbox"
        aria-multiline="true"
        :aria-labelledby="`${id}-${key}`"
        spellcheck="false"
        @input="input(key)"
      />
    </div>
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

.row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-md);
}

.failed {
  color: var(--color-destructive);
}

.field {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
}

.label {
  font-weight: var(--label-weight);
}

.box {
  min-height: var(--box-min-height);
  padding: var(--space-sm);
  border: var(--border-width) solid var(--color-input-border);
  border-radius: var(--radius-control);
}
</style>
