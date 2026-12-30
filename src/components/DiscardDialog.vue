<script setup lang="ts">
import AppButton from './AppButton.vue'
import AppDialog from './AppDialog.vue'

// The one question before typed text is left behind; true means discard it.
defineEmits<{ answer: [discard: boolean] }>()
</script>

<template>
  <AppDialog title="Discard what you typed?" @close="$emit('answer', false)">
    <!-- "Keep editing" is first, so the dialog focuses it. -->
    <div class="actions">
      <AppButton variant="secondary" @click="$emit('answer', false)">Keep editing</AppButton>
      <AppButton @click="$emit('answer', true)">Discard</AppButton>
    </div>
  </AppDialog>
</template>

<style scoped>
.actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-sm);
}
</style>
