<script lang="ts">
// The open dialogs, the oldest first. Only the last one handles keys.
const stack: object[] = []
</script>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, useId } from 'vue'

// A hand-made modal: jsdom support for the native dialog element is limited.
// top: held near the top of the window, so what is above growing content does not move.
defineProps<{ title: string; top?: boolean }>()
const emit = defineEmits<{ close: [] }>()

const titleId = useId()
const dialog = ref<HTMLElement>()
// Read now: a field with autofocus takes focus before this dialog has mounted.
const opener = document.activeElement as HTMLElement | null
// Focusing a note box again would not bring its caret back, so that is kept too. An input keeps its own.
const selection = getSelection()!
const range =
  opener?.closest('[contenteditable]') && selection.rangeCount ? selection.getRangeAt(0).cloneRange() : undefined
// A live range moves to the parent when its node is removed, so the nodes are kept apart.
const ends = range ? [range.startContainer, range.endContainer] : []

const focusable = () => [
  ...dialog.value!.querySelectorAll<HTMLElement>(
    'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)',
  ),
]

// On the document, so it still runs after focus drops to the body (a disabled control).
function onKeydown(event: KeyboardEvent) {
  if (stack.at(-1) !== onKeydown) return
  if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
  } else if (event.key === 'Tab') {
    const items = focusable()
    const at = items.indexOf(document.activeElement as HTMLElement)
    if (event.shiftKey ? at <= 0 : at === -1 || at === items.length - 1) {
      event.preventDefault()
      items.at(event.shiftKey ? -1 : 0)?.focus()
    }
  }
}

// A late focus() from the screen behind would send the typing there. Not `inert`: that loses the caret in a note.
let inside: HTMLElement | undefined
function onFocusin(event: FocusEvent) {
  if (stack.at(-1) !== onKeydown) return
  if (dialog.value!.contains(event.target as Node)) inside = event.target as HTMLElement
  else (inside?.isConnected ? inside : (focusable()[0] ?? dialog.value!)).focus()
}

onMounted(() => {
  stack.push(onKeydown)
  document.addEventListener('keydown', onKeydown)
  document.addEventListener('focusin', onFocusin)
  if (dialog.value!.contains(document.activeElement)) inside = document.activeElement as HTMLElement
  else (focusable()[0] ?? dialog.value!).focus()
})
onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
  document.removeEventListener('focusin', onFocusin)
  const top = stack.at(-1) === onKeydown
  stack.splice(stack.indexOf(onKeydown), 1)
  // A dialog closed from under another one must not take the focus out of it.
  if (!top) return
  opener?.focus()
  if (range && ends.every((node) => node.isConnected)) {
    selection.removeAllRanges()
    selection.addRange(range)
  }
})
</script>

<template>
  <!-- A backdrop click does nothing, so typed input is not lost. -->
  <div class="backdrop" @mousedown.self.prevent>
    <div ref="dialog" class="dialog" :class="{ top }" role="dialog" aria-modal="true" :aria-labelledby="titleId" tabindex="-1">
      <h2 :id="titleId">{{ title }}</h2>
      <slot />
    </div>
  </div>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  display: flex;
  overflow: auto;
  padding: var(--space-md);
  background: var(--color-backdrop);
  /* Above the patient bar of the case file, which has 2. */
  z-index: 3;
}

/* Auto margins centre the dialog and still let a short window scroll to its top. */
.dialog {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  width: var(--dialog-width);
  max-width: 100%;
  height: max-content;
  margin: auto;
  padding: var(--space-xl);
  background: var(--color-dominant);
  border-radius: var(--radius-card);
}

/* With the backdrop's padding this is --space-xl from the top of the window. */
.top {
  margin-top: calc(var(--space-xl) - var(--space-md));
}
</style>
