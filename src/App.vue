<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { getSession } from './adapters/desktop'

const startupError = 'icmed could not open its records'
const heading = ref('')

onMounted(async () => {
  if (!('__TAURI_INTERNALS__' in window)) return
  try {
    const { kind } = await getSession()
    if (kind === 'setup_required') heading.value = 'Set up this PC'
    else if (kind === 'startup_error') heading.value = startupError
  } catch {
    heading.value = startupError
  }
})
</script>

<template>
  <main>
    <h1 v-if="heading">{{ heading }}</h1>
  </main>
</template>
