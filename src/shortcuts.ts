import { ref } from 'vue'

/** True while the search pop-up is asked for. App.vue shows it, only while the session is unlocked. */
export const searchOpen = ref(false)
