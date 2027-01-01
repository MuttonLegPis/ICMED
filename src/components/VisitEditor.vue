<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router'
import { useAdapter, type Visit } from '../adapters/DataAdapter'
import { setBeforeClose } from '../before-close'
import { formatIstDate, istToday } from '../ist-date'
import { BAD_VISIT_DATE, boxTooLong, TEXT_NOT_ADDED, VISIT_NOT_SAVED } from '../messages'
import { append, BOX_LIMIT, bullet, plainText, sanitize } from '../rich-text'
import { useSession } from '../session'
import { useShortcut } from '../shortcuts'
import { UNIT_NAMES } from '../types/session'
import AppButton from './AppButton.vue'
import AppDialog from './AppDialog.vue'
import NoticeBanner from './NoticeBanner.vue'
import TextField from './TextField.vue'

// others: this patient's other visits, newest first. trashed: the other unit deleted this record.
const props = defineProps<{ patientId: string; visit: Visit; others: Visit[]; isNew: boolean; trashed: boolean }>()
const emit = defineEmits<{ saved: [visit: Visit]; done: []; print: [] }>()

const BOXES = { complain: 'Complain', treatment: 'Treatment', footnote: 'Footnote' } as const
type Box = keyof typeof BOXES
const KEYS = Object.keys(BOXES) as Box[]
// Label and editing command.
const TOOLS = [
  ['Bold', 'bold'],
  ['Italic', 'italic'],
  ['Underline', 'underline'],
  ['Bullet list', 'insertUnorderedList'],
]

const adapter = useAdapter()
const { session } = useSession()
const id = useId()

// Sanitized, and '' when there is no text, so formatting alone stores nothing.
const clean = (html: string) => {
  const safe = sanitize(html)
  return plainText(safe) ? safe : ''
}
const cleaned = (text: Record<Box, string>) => ({
  date: date.value,
  complain: clean(text.complain),
  treatment: clean(text.treatment),
  footnote: clean(text.footnote),
})

const date = ref(istToday(new Date(props.visit.visitDate))) // the last good date
const dateValue = ref(date.value) // what the field holds, which may be no date yet
const today = ref(istToday())
const badDate = ref(false)

// Filled from the boxes as they are typed in. Saving reads this, never the page.
const draft = {
  complain: props.visit.complain,
  treatment: props.visit.treatment,
  footnote: props.visit.footnote,
}
let written = cleaned(draft)
let stored = !props.isNew

// For a new visit: the newest one, from either unit, dated on or before it, whose box has text.
const earlier = (key: 'treatment' | 'footnote') =>
  computed(() =>
    props.isNew
      ? props.others.find((v) => istToday(new Date(v.visitDate)) <= date.value && clean(v[key]))
      : undefined,
  )
const reminder = earlier('footnote')
const lastTreatment = earlier('treatment')
const repeated = ref(false) // once per card, so a double click cannot add it twice

const status = ref<'' | 'saving' | 'saved' | 'failed'>('')
const problem = ref('') // why the last save failed, '' when it did not
const STATUS = { '': '', saving: 'Saving…', saved: 'Saved', failed: 'Not saved' }

let timer: ReturnType<typeof setTimeout> | undefined
let queue: Promise<boolean> = Promise.resolve(true)

// Changes typed, and how many of them a successful write has covered.
let typed = 0
let kept = 0
async function write() {
  const at = typed
  try {
    const next = cleaned(draft)
    // Over the sync limit nothing is sent, so no box is ever stored that could not sync.
    const long = KEYS.find((key) => next[key].length > BOX_LIMIT)
    if (long) {
      problem.value = boxTooLong(BOXES[long])
      status.value = 'failed'
      return false
    }
    const changed = next.date !== written.date || KEYS.some((key) => next[key] !== written[key])
    // An untouched new visit is never stored.
    if (changed && (stored || KEYS.some((key) => next[key]))) {
      const saved = await adapter.saveVisit({ id: props.visit.id, patientId: props.patientId, ...next })
      written = next
      stored = true
      emit('saved', saved)
    }
    problem.value = ''
    kept = at
    // Newer changes keep "Saving…" until a later write covers them.
    if (kept === typed && status.value) status.value = stored ? 'saved' : ''
    return true
  } catch {
    problem.value = VISIT_NOT_SAVED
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

function changed() {
  typed++
  status.value = 'saving'
  timer ??= setTimeout(save, 1000) // never restarted: a maximum wait, not a debounce
}

// Not on "change", which fires while a date is still being typed. A bad value leaves the date as it was.
function applyDate() {
  today.value = istToday() // midnight may have passed
  const value = dateValue.value
  // The length refuses a six-digit year, which would pass the string comparison.
  // An unchanged date is never bad: a PC with a wrong clock may have written a future one.
  badDate.value = value !== date.value && !(value.length === 10 && value >= '1900-01-01' && value <= today.value)
  if (badDate.value || value === date.value) return
  date.value = value
  changed()
}

function leftDate() {
  applyDate()
  saveNow()
}

/** True when nothing is left unwritten. */
async function flush() {
  applyDate()
  let ok = await save()
  while (ok && kept !== typed) ok = await save()
  return ok
}

// What Ctrl+S reads out. The automatic saves stay silent.
const spoken = ref('')

// Ctrl+S answers also when there was nothing to write, which write() does not.
useShortcut('save', async () => {
  spoken.value = ''
  if (!(await flush()) || !stored) return
  // The date on screen is not the stored one.
  if (badDate.value) {
    status.value = ''
    return
  }
  status.value = 'saved'
  // Later: with nothing to write, emptying and filling would otherwise be one change and not read again.
  setTimeout(() => {
    if (kept === typed) spoken.value = 'Saved'
  }, 100)
})

// Leaving a box or the window saves at once. The timer alone already bounds the wait.
function saveNow() {
  if (timer || problem.value) save()
}
const hidden = () => document.visibilityState === 'hidden' && saveNow()

// Set while the dialog waits: the label of its second button and the answer everyone gets.
const asking = ref<{ leave: string; answer: (leave: boolean) => void }>()
let pending: Promise<boolean> | undefined

async function mayLeave(leave: string) {
  // A locked app must not be held on this screen.
  if (session.value?.kind !== 'unlocked') return true
  if (!pending && (await flush())) return true
  // The window X can ask while Leave still waits: one answer then does both, so the button says so.
  if (asking.value) asking.value.leave = leave
  return (pending ??= new Promise<boolean>((answer) => (asking.value = { leave, answer })))
}

async function answer(leave: boolean) {
  // Leaving does not stop later writes: if the window stays open (the app may still ask about unsent changes),
  // the card must keep saving, or Done would remove it with its text unstored.
  asking.value!.answer(leave)
  asking.value = pending = undefined
  if (leave) return
  // After the dialog has given focus back to whatever opened it.
  await nextTick()
  refocus()
}

const boxes: Partial<Record<Box, HTMLElement>> = {}
// The boxes whose last paste was too long to add.
const refused = ref<Partial<Record<Box, boolean>>>({})

// Only what the sanitizer lets through goes in, and the browser's own paste never runs.
function paste(key: Box, event: ClipboardEvent) {
  const html = event.clipboardData?.getData('text/html')
  const value = html ? sanitize(html) : (event.clipboardData?.getData('text/plain') ?? '')
  // Markup around nothing, as for a copied image, is not inserted.
  if (html ? !plainText(value) : !value) return
  let stored = value
  if (!html) {
    const holder = document.createElement('div')
    holder.textContent = value
    stored = holder.innerHTML.replace(/\r?\n/g, '<div></div>')
  }
  if (fits(key, stored)) document.execCommand(html ? 'insertHTML' : 'insertText', false, value)
}

// False, with the message under the box, when the box cannot take that much more.
function fits(key: Box, added: string) {
  // shortcut: a selection the paste would replace is counted too, so pasting over selected text in a
  // nearly full box can be refused; subtract the selection's HTML if that ever happens.
  if (sanitize(boxes[key]!.innerHTML).length + added.length <= BOX_LIMIT) return true
  refused.value[key] = true
  return false
}

let beforeRepeat: string | undefined // the Treatment box before Repeat

function repeat() {
  const html = sanitize(lastTreatment.value!.treatment)
  if (!fits('treatment', html)) return
  repeated.value = true
  beforeRepeat = boxes.treatment!.innerHTML
  boxes.treatment!.focus()
  append(boxes.treatment!, html)
}

function input(key: Box, event: Event) {
  const box = boxes[key]!
  refused.value[key] = false
  // Undo does not take back the empty line append() added, so finish it here.
  if (key === 'treatment' && (event as InputEvent).inputType === 'historyUndo') {
    if (box.innerHTML === `${beforeRepeat}<div><br></div>`) box.lastChild!.remove()
    if (box.innerHTML === beforeRepeat) repeated.value = false
  }
  draft[key] = box.innerHTML
  changed()
}

const card = ref<HTMLElement>()
const dateField = ref<InstanceType<typeof TextField>>()
const tools = ref<HTMLElement>()

/** Puts the caret at the end of Complain. A new card is also scrolled to just under the patient bar. */
function focus() {
  const box = boxes.complain!
  box.focus({ preventScroll: true })
  getSelection()?.selectAllChildren(box)
  getSelection()?.collapseToEnd()
  if (props.isNew) card.value!.scrollIntoView()
  // A box taller than the window has to show its end, where the caret is.
  else box.scrollIntoView({ block: box.offsetHeight > innerHeight ? 'end' : 'nearest' })
}

// Where the toolbar acts when no box has focus.
let last: { box: HTMLElement; range?: Range } | undefined

function left(key: Box, event: FocusEvent) {
  const box = boxes[key]
  if (!box) return // the card is closing
  const selection = getSelection()!
  const inside = selection.rangeCount && box.contains(selection.anchorNode)
  last = { box, range: inside ? selection.getRangeAt(0).cloneRange() : undefined }
  // A save started by Tab to "Try again" could remove the button before it is pressed.
  if (!(event.relatedTarget as Element | null)?.closest('.problem')) saveNow()
}

const pressed = ref<Record<string, boolean>>({})

// Outside the boxes the buttons keep what they last showed.
function showMarks() {
  const node = getSelection()?.anchorNode
  if (!node || !KEYS.some((key) => boxes[key]?.contains(node))) return
  for (const [, command] of TOOLS) pressed.value[command] = document.queryCommandState(command)
}

/** Puts focus and selection back in the box that last had them, Complain if none did. */
function refocus() {
  if (KEYS.some((key) => boxes[key] === document.activeElement)) return
  if (!last) return focus()
  last.box.focus()
  if (last.range) {
    getSelection()!.removeAllRanges()
    getSelection()!.addRange(last.range)
  }
}

function retry() {
  refocus()
  save()
}

function format(command: string) {
  refocus()
  if (command === 'insertUnorderedList') bullet()
  else document.execCommand(command)
  showMarks()
}

// The height of the sticky tool row, which the scroll padding has to clear too.
const root = document.documentElement.style
const resized = new ResizeObserver(() => root.setProperty('--toolbar-height', `${tools.value?.offsetHeight ?? 0}px`))

// Set once: binding the content would move the caret on every key.
onMounted(() => {
  for (const key of KEYS) boxes[key]!.innerHTML = sanitize(props.visit[key])
  resized.observe(tools.value!)
  document.addEventListener('selectionchange', showMarks)
  document.addEventListener('visibilitychange', hidden)
  window.addEventListener('blur', saveNow)
  setBeforeClose(() => mayLeave('Close without saving'))
})
onBeforeUnmount(() => {
  setBeforeClose(undefined)
  resized.disconnect()
  root.removeProperty('--toolbar-height')
  document.removeEventListener('selectionchange', showMarks)
  document.removeEventListener('visibilitychange', hidden)
  window.removeEventListener('blur', saveNow)
})
const guard = () => mayLeave('Leave without saving')
onBeforeRouteLeave(guard)
onBeforeRouteUpdate(guard) // another patient is the same route with another id

/** For Done and for opening another card: also false, with focus on the date, while the date is bad. */
async function finish() {
  if (!(await flush())) return false
  if (badDate.value) dateField.value!.focus()
  return !badDate.value
}

defineExpose({ flush, finish, focus })
</script>

<template>
  <article ref="card" class="card">
    <NoticeBanner v-if="reminder" class="reminder">
      <div class="label">Footnote from {{ formatIstDate(new Date(reminder.visitDate)) }}</div>
      <div class="rich-text" v-html="sanitize(reminder.footnote)" />
    </NoticeBanner>
    <div class="date">
      <TextField
        ref="dateField"
        v-model="dateValue"
        label="Visit date"
        type="date"
        min="1900-01-01"
        :max="today"
        :error="badDate ? BAD_VISIT_DATE : undefined"
        announce
        @focus="today = istToday()"
        @blur="leftDate"
      >
        <template #suffix><span class="unit muted">{{ UNIT_NAMES[visit.clinicId] }}</span></template>
      </TextField>
    </div>
    <div ref="tools" class="tools">
      <div class="row">
        <div class="group" role="group" aria-label="Formatting">
          <AppButton
            v-for="[name, command] in TOOLS"
            :key="command"
            variant="secondary"
            :aria-pressed="pressed[command] ?? false"
            @mousedown.prevent
            @click="format(command)"
          >
            {{ name }}
          </AppButton>
        </div>
        <div class="state">
          <span class="status muted" :class="{ failed: status === 'failed' }">{{ STATUS[status] }}</span>
          <AppButton
            variant="secondary"
            title="Print (Ctrl+P)"
            aria-keyshortcuts="Control+P"
            :disabled="trashed"
            :aria-label="`Print visit of ${formatIstDate(new Date(visit.visitDate))}`"
            @mousedown.prevent
            @click="emit('print')"
          >
            Print
          </AppButton>
          <AppButton variant="secondary" @click="emit('done')">Done</AppButton>
        </div>
      </div>
      <p v-if="trashed" class="label failed" role="status">
        Moved to Trash at the other unit. What you type is still saved, and restoring brings it back.
      </p>
      <div v-if="problem" class="row problem">
        <p class="failed" role="alert">{{ problem }}</p>
        <!-- Text that is too long would only fail again. -->
        <AppButton v-if="problem === VISIT_NOT_SAVED" variant="secondary" @click="retry">Try again</AppButton>
      </div>
    </div>
    <div v-for="(label, key) in BOXES" :key="key" class="field">
      <div class="head">
        <div :id="`${id}-${key}`" class="label">{{ label }}</div>
        <div v-if="key === 'treatment' && lastTreatment" class="repeat">
          <AppButton
            variant="secondary"
            title="Repeat last treatment"
            aria-label="Repeat last treatment"
            :disabled="repeated"
            @mousedown.prevent
            @click="repeat"
          >
            <svg
              aria-hidden="true"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3" />
            </svg>
          </AppButton>
          <span class="muted">From {{ formatIstDate(new Date(lastTreatment.visitDate)) }}</span>
        </div>
      </div>
      <div
        :ref="(el) => (boxes[key] = el as HTMLElement)"
        class="box rich-text"
        contenteditable="true"
        role="textbox"
        aria-multiline="true"
        :aria-labelledby="`${id}-${key}`"
        spellcheck="false"
        @input="input(key, $event)"
        @focusout="left(key, $event)"
        @paste.prevent="paste(key, $event)"
        @drop.prevent
      />
      <p v-if="refused[key]" class="failed" role="alert">{{ TEXT_NOT_ADDED }}</p>
    </div>
    <p class="visually-hidden" role="status">{{ spoken }}</p>
    <AppDialog v-if="asking" title="This visit is not saved" @close="answer(false)">
      <p>If you leave now, the text typed since the last save will be lost.</p>
      <!-- "Stay on this page" is first, so the dialog focuses it. -->
      <div class="actions">
        <AppButton variant="secondary" @click="answer(false)">Stay on this page</AppButton>
        <AppButton variant="destructive" @click="answer(true)">{{ asking.leave }}</AppButton>
      </div>
    </AppDialog>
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
  /* The scroll padding counts the tool row, which belongs below the card's top. */
  scroll-margin-top: calc(-1 * var(--toolbar-height));
}

.card > .reminder {
  border: var(--accent-line-width) solid var(--color-accent);
  border-radius: var(--radius-control);
}

/* Above the disabled Repeat button, which its opacity would paint over this row; below the header and patient bar. */
.tools {
  position: sticky;
  z-index: 1;
  top: calc(var(--header-height) + var(--bar-height));
  padding: var(--space-sm) 0;
  background: var(--color-dominant);
  border-bottom: var(--border-width) solid var(--color-border);
}

/* As wide as a date needs, with the unit beside it. */
.date :deep(input) {
  width: auto;
}

.unit {
  align-self: center;
  margin-left: var(--space-sm);
}

.muted {
  color: var(--color-text-muted);
  font-weight: var(--body-weight);
}

.row,
.group,
.state,
.head,
.repeat {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-sm);
}

.head {
  justify-content: space-between;
}

.repeat svg {
  display: block;
}

.state {
  margin-left: auto;
  gap: var(--space-md);
}

/* The padding gives back what the thicker border takes, so the buttons do not shift. */
.group > button[aria-pressed='true'] {
  padding: 0 calc(var(--space-md) + var(--border-width) - var(--accent-line-width));
  background: var(--color-secondary);
  border: var(--accent-line-width) solid var(--color-accent);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--space-sm);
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
