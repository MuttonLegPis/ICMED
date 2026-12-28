<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppButton from '../components/AppButton.vue'
import AppHeader from '../components/AppHeader.vue'
import EmptyState from '../components/EmptyState.vue'
import NoticeBanner from '../components/NoticeBanner.vue'
import { formatIstDate, msUntilIstMidnight } from '../ist-date'
import { useSession } from '../session'
import { UNIT_NAMES, type Notice } from '../types/session'

const NOTICES: Record<Notice, string> = {
  password_changed:
    'The password for this unit has changed. Next time you open the app, log in with the new password.',
  recovery_session:
    'Opened with the recovery code. Changes stay on this PC until you next log in with the password.',
}

const { session } = useSession()
const router = useRouter()
const home = computed(() => (session.value?.kind === 'unlocked' ? session.value : null))

const today = ref('')
const heading = ref<HTMLElement>()
let timer: ReturnType<typeof setTimeout> | undefined

function refresh() {
  clearTimeout(timer)
  today.value = formatIstDate()
  timer = setTimeout(refresh, msUntilIstMidnight())
}
// A sleeping PC can miss the timer.
function onVisible() {
  if (document.visibilityState === 'visible') refresh()
}

refresh()
onMounted(() => {
  heading.value?.focus()
  document.addEventListener('visibilitychange', onVisible)
})
onUnmounted(() => {
  clearTimeout(timer)
  document.removeEventListener('visibilitychange', onVisible)
})
</script>

<template>
  <template v-if="home">
    <AppHeader :clinic-id="home.clinicId" />
    <NoticeBanner v-if="home.notice">{{ NOTICES[home.notice] }}</NoticeBanner>
    <main>
      <div class="title">
        <h1 ref="heading" tabindex="-1">Today's visits</h1>
        <AppButton @click="router.push({ name: 'patient-new' })">New patient</AppButton>
      </div>
      <p class="date">{{ today }}</p>
      <EmptyState
        heading="No visits today"
        :body="`Visits written today at ${UNIT_NAMES[home.clinicId]} will be listed here. Adding patients and visits is not available in this version yet.`"
      />
    </main>
  </template>
</template>

<style scoped>
main {
  max-width: var(--content-max-width);
  margin: 0 auto;
  padding: var(--space-xl) var(--space-lg);
}

.title {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.date {
  margin-bottom: var(--space-lg);
  color: var(--color-text-muted);
}
</style>
