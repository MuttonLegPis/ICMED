<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { useAdapter } from '../adapters/DataAdapter'
import { setBeforeClose } from '../before-close'
import AppButton from '../components/AppButton.vue'
import AppHeader from '../components/AppHeader.vue'
import DiscardDialog from '../components/DiscardDialog.vue'
import TextField from '../components/TextField.vue'
import { SETTINGS_NOT_LOADED, SETTINGS_NOT_SAVED } from '../messages'
import { useSession } from '../session'
import { saving, useShortcut } from '../shortcuts'

const adapter = useAdapter()
const router = useRouter()
const { session } = useSession()
const unit = computed(() => (session.value?.kind === 'unlocked' ? session.value.clinicId : null))

const form = reactive({ name: '', address: '', phone: '' })
// What is stored, to tell whether leaving would lose anything.
const opened = { ...form }
// The fields appear only once they are filled in, so blanks can never be saved over a header.
const loaded = ref(false)
const failed = ref(false)
const busy = ref(false)
const saved = ref(false)
const error = ref('')
const heading = ref<HTMLElement>()
// Set while the discard dialog waits for an answer.
const answer = ref<(leave: boolean) => void>()
let shown = true // false once the page is left, when a late answer must do nothing

// At once, so that no key gets in between the press and "Saving…".
watch(busy, (value) => (saving.value = value), { flush: 'sync' })
// At once too, or the trimmed values that a save puts in the fields would take "Saved" away.
watch(form, () => (saved.value = false), { flush: 'sync' })

async function load() {
  heading.value?.focus()
  failed.value = false
  try {
    const header = await adapter.getClinicHeader()
    if (!shown) return
    Object.assign(form, header)
    Object.assign(opened, header)
    loaded.value = true
  } catch {
    failed.value = true
  }
}

const changed = () => Object.entries(opened).some(([key, value]) => form[key as keyof typeof opened] !== value)

function leave(yes: boolean) {
  answer.value?.(yes)
  answer.value = undefined
}

function guard() {
  // A locked app must not be held on this screen.
  if (!changed() || session.value?.kind !== 'unlocked') return true
  // The window X can ask while a button still waits: that one stays here.
  leave(false)
  return new Promise<boolean>((resolve) => (answer.value = resolve))
}
onBeforeRouteLeave(guard)

onMounted(() => {
  setBeforeClose(async () => guard())
  void load()
})
onBeforeUnmount(() => setBeforeClose(undefined))
onUnmounted(() => {
  shown = false
  saving.value = false
})

async function save() {
  if (busy.value || !loaded.value) return
  const focused = document.activeElement as HTMLElement | null
  error.value = ''
  saved.value = false
  busy.value = true
  try {
    const stored = await adapter.saveClinicHeader({ ...form })
    Object.assign(form, stored)
    Object.assign(opened, stored)
    saved.value = true
  } catch {
    error.value = SETTINGS_NOT_SAVED
  }
  busy.value = false
  // A disabled control loses the focus, so it goes back once enabled again.
  await nextTick()
  if (shown && document.activeElement === document.body) focused?.focus()
}
useShortcut('save', save)

function submitOnEnter(event: KeyboardEvent) {
  // Not from Address or the button, and not the Enter that ends input method composing.
  if (!(event.target instanceof HTMLInputElement) || event.isComposing) return
  event.preventDefault()
  save()
}
</script>

<template>
  <template v-if="unit">
    <AppHeader :clinic-id="unit" />
    <main>
      <div><AppButton variant="link" :disabled="busy" @click="router.back()">Back</AppButton></div>
      <h1 ref="heading" tabindex="-1">Settings</h1>
      <h2>Clinic header</h2>
      <p class="muted">Printed at the top of the page from this PC. The other unit sets its own.</p>
      <form v-if="loaded" novalidate @submit.prevent="save" @keydown.enter="submitOnEnter">
        <TextField
          v-model="form.name"
          label="Clinic name"
          :disabled="busy"
          autofocus
          autocomplete="off"
          spellcheck="false"
          maxlength="200"
        />
        <TextField
          v-model="form.address"
          label="Address"
          multiline
          :disabled="busy"
          autocomplete="off"
          spellcheck="false"
          maxlength="1000"
        />
        <TextField
          v-model="form.phone"
          label="Phone"
          :disabled="busy"
          inputmode="tel"
          autocomplete="off"
          maxlength="64"
        />
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <div class="save">
          <AppButton type="submit" :disabled="busy">{{ busy ? 'Saving…' : 'Save settings' }}</AppButton>
          <span role="status">{{ saved ? 'Saved' : '' }}</span>
        </div>
      </form>
      <template v-else-if="failed">
        <p class="error" role="alert">{{ SETTINGS_NOT_LOADED }}</p>
        <div><AppButton variant="secondary" @click="load">Try again</AppButton></div>
      </template>
    </main>
    <DiscardDialog v-if="answer" @answer="leave" />
  </template>
</template>

<style scoped>
main {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  max-width: var(--content-max-width);
  margin: 0 auto;
  padding: var(--space-xl) var(--space-lg) var(--space-lg);
}

h2 {
  margin-top: var(--space-sm);
  font-size: var(--body-size);
  line-height: var(--body-line);
}

form {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: var(--card-width);
  max-width: 100%;
}

.save {
  display: flex;
  align-items: center;
  gap: var(--space-md);
}

.muted {
  color: var(--color-text-muted);
}

.error {
  color: var(--color-destructive);
}
</style>
