<script setup lang="ts">
import { computed } from 'vue'
import { useAdapter } from '../adapters/DataAdapter'
import AppButton from '../components/AppButton.vue'
import AuthCard from '../components/AuthCard.vue'
import { useSession } from '../session'

const adapter = useAdapter()
const { session } = useSession()
const failure = computed(() => (session.value?.kind === 'startup_error' ? session.value : null))
</script>

<template>
  <AuthCard>
    <h1>icmed could not open its records</h1>
    <p>Close the app and open it again. If this keeps happening, contact the developer. Do not delete any files.</p>
    <div v-if="failure" class="details">
      <p v-if="failure.path">{{ failure.path }}</p>
      <p>{{ failure.code }}</p>
    </div>
    <AppButton variant="secondary" @click="adapter.closeApp()">Close app</AppButton>
  </AuthCard>
</template>

<style scoped>
/* A long Windows path has no spaces to break at. */
.details {
  color: var(--color-text-muted);
  overflow-wrap: anywhere;
}
</style>
