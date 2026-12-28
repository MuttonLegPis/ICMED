<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAdapter, type Patient } from '../adapters/DataAdapter'
import AppButton from '../components/AppButton.vue'
import AppHeader from '../components/AppHeader.vue'
import PatientDetails from '../components/PatientDetails.vue'
import { useSession } from '../session'

const adapter = useAdapter()
const route = useRoute()
const router = useRouter()
const { session } = useSession()
const unit = computed(() => (session.value?.kind === 'unlocked' ? session.value.clinicId : null))

const patient = ref<Patient>()
const failed = ref(false)
const heading = ref<HTMLElement>()

onMounted(async () => {
  try {
    patient.value = await adapter.getPatient(String(route.params.id))
  } catch {
    failed.value = true
  }
  await nextTick()
  heading.value?.focus()
})
</script>

<template>
  <template v-if="unit">
    <AppHeader :clinic-id="unit" />
    <main>
      <AppButton variant="link" @click="router.push({ name: 'home' })">Back to patients</AppButton>
      <template v-if="patient">
        <h1 ref="heading" tabindex="-1">{{ patient.fullName }}</h1>
        <PatientDetails :patient="patient" />
      </template>
      <h1 v-else-if="failed" ref="heading" tabindex="-1">This case file could not be opened.</h1>
    </main>
  </template>
</template>

<style scoped>
main {
  max-width: var(--content-max-width);
  margin: 0 auto;
  padding: var(--space-xl) var(--space-lg);
}

h1 {
  margin-top: var(--space-md);
  overflow-wrap: anywhere;
}
</style>
