<script setup lang="ts">
import { computed } from 'vue'
import AuthCard from '../components/AuthCard.vue'
import { useSession } from '../session'
import { UNIT_NAMES } from '../types/session'

const { session } = useSession()
const unit = computed(() => (session.value?.kind === 'locked' ? UNIT_NAMES[session.value.clinicId] : ''))
</script>

<template>
  <AuthCard>
    <h1>{{ unit }} Unit</h1>
  </AuthCard>
</template>
