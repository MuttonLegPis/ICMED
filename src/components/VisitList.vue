<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { newestVisitFirst, useAdapter, type Patient, type Visit } from '../adapters/DataAdapter'
import { useSession } from '../session'
import AppButton from './AppButton.vue'
import EmptyState from './EmptyState.vue'
import VisitCard from './VisitCard.vue'
import VisitEditor from './VisitEditor.vue'

const props = defineProps<{ patient: Patient }>()

const adapter = useAdapter()
const { session } = useSession()
const unit = computed(() => (session.value?.kind === 'unlocked' ? session.value.clinicId : null))

const visits = ref<Visit[]>() // undefined until the answer
const failed = ref(false)
const writing = ref<string>() // the visit in the writing card
const added = ref<string>() // the one made by New visit
let unstored: string | undefined // the new one, until its first save
let editor = null as InstanceType<typeof VisitEditor> | null
const newButton = ref<InstanceType<typeof AppButton>>()

onMounted(async () => {
  try {
    visits.value = await adapter.listVisits(props.patient.id)
  } catch {
    failed.value = true
  }
})

/** Saves and closes the writing card. False when it has to stay open. */
async function close() {
  const id = writing.value
  if (!id) return true
  // Another click may have closed it while this one waited.
  if (!(await editor!.flush()) || writing.value !== id) return false
  if (id === unstored) visits.value = visits.value!.filter((v) => v.id !== id)
  visits.value!.sort(newestVisitFirst)
  writing.value = undefined
  return true
}

async function newVisit() {
  if (!unit.value || !(await close())) return
  const id = crypto.randomUUID()
  const empty = { complain: '', treatment: '', footnote: '' }
  visits.value!.unshift({ id, clinicId: unit.value, visitDate: new Date().toISOString(), ...empty })
  writing.value = added.value = unstored = id
  await nextTick()
  editor?.focus()
}

function saved(visit: Visit) {
  visits.value = visits.value!.map((v) => (v.id === visit.id ? visit : v))
  if (visit.id === unstored) unstored = undefined
}

async function done() {
  if (!(await close())) return
  await nextTick()
  newButton.value?.$el.focus()
}
</script>

<template>
  <section>
    <div class="title">
      <h2>Visits</h2>
      <AppButton v-if="visits" ref="newButton" @click="newVisit">New visit</AppButton>
    </div>
    <p v-if="failed" class="failed" role="alert">Could not load visits.</p>
    <template v-if="visits">
      <EmptyState v-if="!visits.length" heading="No visits yet" body="Select New visit to write the first one." />
      <!-- One wrapper for both forms, so the first save never remounts the writing card. -->
      <div v-for="visit in visits" :key="visit.id">
        <VisitEditor
          v-if="visit.id === writing"
          :ref="(el) => (editor = el as InstanceType<typeof VisitEditor> | null)"
          :patient-id="patient.id"
          :visit="visit"
          :is-new="visit.id === added"
          @saved="saved"
          @done="done"
        />
        <VisitCard v-else :visit="visit" />
      </div>
    </template>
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
  justify-content: space-between;
}

.failed {
  color: var(--color-destructive);
}
</style>
