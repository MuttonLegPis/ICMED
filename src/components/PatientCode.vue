<script setup lang="ts">
import type { Patient } from '../adapters/DataAdapter'

defineProps<{ patient: Pick<Patient, 'patientCode' | 'duplicateCode'> }>()
</script>

<template>
  <span>{{ patient.patientCode }}<span v-if="patient.duplicateCode" class="duplicate"> Duplicate code</span></span>
</template>

<style scoped>
.duplicate {
  color: var(--color-destructive);
}
</style>
