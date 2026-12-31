<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { newestVisitFirst, useAdapter, type Patient, type Visit } from '../adapters/DataAdapter'
import { formatIstDate, istToday } from '../ist-date'
import { useSession } from '../session'
import { searchOpen } from '../shortcuts'
import AppButton from './AppButton.vue'
import AppDialog from './AppDialog.vue'
import DeleteDialog from './DeleteDialog.vue'
import EmptyState from './EmptyState.vue'
import PrintSheet from './PrintSheet.vue'
import VisitCard from './VisitCard.vue'
import VisitEditor from './VisitEditor.vue'

// refresh: brings the whole case file up to date; false when it could not be read.
// trashed: the other unit deleted the case file, so nothing can be started on it.
const props = defineProps<{ patient: Patient; trashed: boolean; refresh: () => Promise<boolean> }>()
// gone: the closed card's visit is not stored any more, so the page has to compare.
// loaded: the first read has ended, so there is now something to compare with.
const emit = defineEmits<{ unread: []; gone: []; loaded: [] }>()

const adapter = useAdapter()
const { session } = useSession()
const unit = computed(() => (session.value?.kind === 'unlocked' ? session.value.clinicId : null))

const visits = ref<Visit[]>() // undefined until the answer
const failed = ref(false)
const expanded = ref(new Set<string>())
const writing = ref<string>() // the visit in the writing card
const added = ref<string>() // the one made by New visit
let unstored: string | undefined // the new one, until its first save
const gone = ref<string>() // the written visit that the last re-read did not have
let editor: InstanceType<typeof VisitEditor> | undefined // the writing card, while one is open
const newButton = ref<InstanceType<typeof AppButton>>()
const sheet = ref<InstanceType<typeof PrintSheet>>()

const heading = ref<HTMLElement>()
const failedBlock = ref<HTMLElement>()
let shown = true // false once the page is left, when a late answer must do nothing

async function load() {
  failed.value = false
  try {
    const found = await adapter.listVisits(props.patient.id)
    if (!shown) return
    visits.value = found
    if (found.length) expanded.value.add(found[0].id)
  } catch {
    failed.value = true
  }
}

// Pressing "Try again" removes the button, which would leave focus on body.
async function retry() {
  await load()
  await nextTick()
  if (failed.value) failedBlock.value?.querySelector('button')?.focus()
  else heading.value?.focus()
}

function toggle(id: string) {
  if (!expanded.value.delete(id)) expanded.value.add(id)
}

onMounted(async () => {
  await load()
  if (shown) emit('loaded')
})
onUnmounted(() => (shown = false))

// One action at a time: a second click while one waits on a save is ignored.
let busy = false
async function once(action: () => Promise<unknown>) {
  if (busy) return
  busy = true
  try {
    await action()
  } finally {
    busy = false
  }
}

/** Saves and closes the writing card. False when it has to stay open. */
async function close() {
  const id = writing.value
  if (!id) return true
  if (!(await editor!.finish())) return false
  const dropped = id === unstored
  if (dropped) visits.value = visits.value!.filter((v) => v.id !== id)
  else expanded.value.add(id)
  visits.value!.sort(newestVisitFirst)
  // Before the read: what is typed into a card that is about to go would be lost.
  writing.value = added.value = unstored = gone.value = undefined
  if (!dropped) await reread(id)
  return true
}

// The other unit may have written it since the card opened (D-05).
async function reread(id: string) {
  try {
    const fresh = (await adapter.listVisits(props.patient.id)).find((v) => v.id === id)
    if (fresh) visits.value = visits.value!.map((v) => (v.id === id ? fresh : v)).sort(newestVisitFirst)
    else emit('gone')
  } catch {
    emit('unread')
  }
}

/** Call before a re-read, and its result with the answer: was the written visit in it? */
function reading() {
  // One not stored before the read began is missing for that reason only.
  const id = writing.value === unstored ? undefined : writing.value
  return (fresh: Visit[]) => {
    if (id && id === writing.value) gone.value = fresh.some((v) => v.id === id) ? undefined : id
  }
}

/** True when the stored visits differ from those shown. The one being written does not count. */
function differs(fresh: Visit[]) {
  if (!visits.value) return false
  const rest = (list: Visit[]) => JSON.stringify(list.filter((v) => v.id !== writing.value))
  return rest(fresh) !== rest(visits.value)
}

/** Takes the stored visits, but keeps what the writing card shows. */
function show(fresh: Visit[]) {
  const open = visits.value?.find((v) => v.id === writing.value)
  visits.value = open ? [...fresh.filter((v) => v.id !== open.id), open].sort(newestVisitFirst) : fresh
  failed.value = false
}

/** Puts that visit in the writing card. No other card may be open. */
async function write(id: string) {
  writing.value = id
  gone.value = undefined
  // Also lets a dialog that is closing give focus back first.
  await nextTick()
  editor?.focus()
}

async function add() {
  const id = crypto.randomUUID()
  const empty = { complain: '', treatment: '', footnote: '' }
  visits.value!.unshift({ id, clinicId: unit.value!, visitDate: new Date().toISOString(), ...empty })
  added.value = unstored = id
  await write(id)
}

// A card is never opened on old text, nor on a visit that went to Trash meanwhile.
const edit = (id: string) =>
  once(async () => {
    if (!(await close()) || !(await props.refresh())) return
    if (visits.value!.some((v) => v.id === id)) return write(id)
    await nextTick()
    newButton.value?.$el.focus()
  })

// Today's visit at this unit, while the question about it is open.
const asking = ref<string>()

const newVisit = () =>
  once(async () => {
    // Not before the visits are in: Ctrl+N can ask at any time.
    if (!unit.value || !visits.value || props.trashed) return
    // A new visit that is still not stored after a save is untouched, so it is the one to write in.
    if (writing.value && writing.value === unstored) {
      if (!(await editor!.flush())) return
      if (unstored) return editor!.focus()
    }
    if (!(await close()) || !(await props.refresh())) return
    const today = istToday()
    const same = visits.value!.find((v) => v.clinicId === unit.value && istToday(new Date(v.visitDate)) === today)
    if (!same) return add()
    // The question would lie under the search pop-up, so the pop-up gives way to it.
    searchOpen.value = false
    await nextTick()
    asking.value = same.id
  })

/** Saves what the writing card holds and leaves it open. False when it could not. */
const save = async () => !writing.value || (await editor!.finish())

// One path for every Print. id: the visit of that card; none means the whole case file.
const printVisits = (id?: string) =>
  once(async () => {
    if (!visits.value || props.trashed) return
    // What is typed is saved first, so that paper and screen agree.
    if (writing.value && !(await editor!.finish())) return
    const read = await props.refresh()
    // The answer also reaches the props.
    await nextTick()
    // In Trash the page has its own notice.
    if (!read) return props.trashed ? undefined : sheet.value?.fail()
    // The written visit stays on screen also when the other unit deleted it.
    const stored = visits.value.filter((v) => v.id !== gone.value)
    const chosen = id ? stored.filter((v) => v.id === id) : stored
    if (id && !chosen.length) return id === writing.value ? undefined : newButton.value?.$el.focus()
    await sheet.value?.print(props.patient, chosen, !id)
  })

/** Ctrl+P: the visit in the writing card, otherwise the whole case file. */
const print = () => printVisits(writing.value)

defineExpose({ reading, differs, show, newVisit, save, print })

function editToday() {
  const id = asking.value!
  asking.value = undefined
  edit(id)
}

function addSecond() {
  asking.value = undefined
  // Read again: the question may have waited a while.
  once(async () => {
    if (await props.refresh()) await add()
  })
}

async function dontOpen() {
  asking.value = undefined
  await nextTick()
  newButton.value?.$el.focus()
}

function saved(visit: Visit) {
  visits.value = visits.value!.map((v) => (v.id === visit.id ? visit : v))
  if (visit.id === unstored) unstored = undefined
}

const cards = new Map<string, InstanceType<typeof VisitCard>>()

// The visit the delete question is about, while it is open.
const deleting = ref<Visit>()

const askDelete = (visit: Visit) =>
  once(async () => {
    // Typed text is saved first. The writing card stays open, and without a save there is no question.
    if (!(await save())) return
    // Ctrl+K during the save: the question would lie under the search pop-up.
    searchOpen.value = false
    await nextTick()
    deleting.value = visit
  })

async function deleted() {
  const { id } = deleting.value!
  const at = visits.value!.findIndex((v) => v.id === id)
  visits.value = visits.value!.filter((v) => v.id !== id)
  cards.delete(id)
  expanded.value.delete(id)
  deleting.value = undefined
  await nextTick()
  const next = visits.value[at] ?? visits.value[at - 1]
  if (!next) newButton.value?.$el.focus()
  else if (next.id === writing.value) editor?.focus()
  else cards.get(next.id)?.focus()
}

const done = () =>
  once(async () => {
    const id = writing.value!
    if (!(await close())) return
    await nextTick()
    // An untouched new visit left no card.
    const card = visits.value!.some((v) => v.id === id) ? cards.get(id) : undefined
    if (card) card.focus()
    else newButton.value?.$el.focus()
  })
</script>

<template>
  <section>
    <div class="title">
      <h2 ref="heading" tabindex="-1">Visits</h2>
      <AppButton
        v-if="visits?.length"
        variant="secondary"
        :title="writing ? undefined : 'Print (Ctrl+P)'"
        :aria-keyshortcuts="writing ? undefined : 'Control+P'"
        :disabled="trashed"
        @mousedown.prevent
        @click="printVisits()"
      >
        Print case file
      </AppButton>
      <AppButton
        v-if="visits"
        ref="newButton"
        title="New visit (Ctrl+N)"
        aria-keyshortcuts="Control+N"
        :disabled="trashed"
        @click="newVisit"
      >
        New visit
      </AppButton>
    </div>
    <div v-if="failed" ref="failedBlock" class="failed">
      <p role="alert">Could not load visits.</p>
      <AppButton variant="secondary" @click="retry">Try again</AppButton>
    </div>
    <template v-if="visits">
      <EmptyState v-if="!visits.length" heading="No visits yet" body="Select New visit to write the first one." />
      <!-- One wrapper for both forms, so the first save never remounts the writing card. -->
      <div v-for="visit in visits" :key="visit.id">
        <VisitEditor
          v-if="visit.id === writing"
          :ref="(el) => el && (editor = el as InstanceType<typeof VisitEditor>)"
          :patient-id="patient.id"
          :visit="visit"
          :others="visits.filter((v) => v.id !== visit.id)"
          :is-new="visit.id === added"
          :trashed="trashed || visit.id === gone"
          @saved="saved"
          @done="done"
          @print="printVisits(visit.id)"
        />
        <VisitCard
          v-else
          :ref="(el) => el && cards.set(visit.id, el as InstanceType<typeof VisitCard>)"
          :visit="visit"
          :expanded="expanded.has(visit.id)"
          :trashed="trashed"
          @toggle="toggle(visit.id)"
          @edit="edit(visit.id)"
          @print="printVisits(visit.id)"
          @delete="askDelete(visit)"
        />
      </div>
    </template>
    <PrintSheet ref="sheet" />
    <DeleteDialog
      v-if="deleting"
      title="Delete this visit?"
      :text="`The visit of ${formatIstDate(new Date(deleting.visitDate))} for ${patient.fullName} will move to Trash. You can restore it from there.`"
      :action="() => adapter.deleteVisit(deleting!.id)"
      @close="deleting = undefined"
      @deleted="deleted"
    />
    <AppDialog v-if="asking" title="There is already a visit today" @close="dontOpen">
      <p>Add to today's visit, or write a second one for today?</p>
      <!-- "Edit today's visit" is first, so the dialog focuses it. -->
      <div class="actions">
        <AppButton @click="editToday">Edit today's visit</AppButton>
        <AppButton variant="secondary" @click="addSecond">Add second visit</AppButton>
        <AppButton variant="link" @click="dontOpen">Don't open a visit</AppButton>
      </div>
    </AppDialog>
  </section>
</template>

<style scoped>
section {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.title {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-sm);
}

/* The buttons stay at the right. */
.title h2 {
  margin-right: auto;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-sm);
}

.failed {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-md);
}

.failed p {
  color: var(--color-destructive);
}

/* Focused by script after a retry, and not a control. */
h2[tabindex='-1']:focus {
  outline: none;
}
</style>
