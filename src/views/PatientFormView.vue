<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAdapter } from '../adapters/DataAdapter'
import AppButton from '../components/AppButton.vue'
import AppHeader from '../components/AppHeader.vue'
import TextField from '../components/TextField.vue'
import { errorMessage } from '../messages'
import { useSession } from '../session'

const GENDERS = { male: 'Male', female: 'Female', other: 'Other' }

const adapter = useAdapter()
const router = useRouter()
const { session } = useSession()
const unit = computed(() => (session.value?.kind === 'unlocked' ? session.value.clinicId : null))

const name = ref('')
const gender = ref('')
const busy = ref(false)
const error = ref('')

async function save() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const id = await adapter.registerPatient({
      fullName: name.value,
      gender: gender.value,
      age: null,
      phone: '',
      address: '',
    })
    // Replace, so Back from the case file does not return to the filled form.
    await router.replace({ name: 'patient', params: { id } })
  } catch (e) {
    error.value = errorMessage(e)
    busy.value = false
  }
}
</script>

<template>
  <template v-if="unit">
    <AppHeader :clinic-id="unit" />
    <main>
      <AppButton variant="link" @click="router.push({ name: 'home' })">Back to patients</AppButton>
      <h1>New patient</h1>
      <form novalidate @submit.prevent="save">
        <TextField v-model="name" label="Name" :disabled="busy" autofocus autocomplete="off" maxlength="200" />
        <fieldset :disabled="busy">
          <legend>Gender</legend>
          <label v-for="(text, value) in GENDERS" :key="value">
            <input v-model="gender" type="radio" name="gender" :value="value" />
            {{ text }}
          </label>
        </fieldset>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <AppButton type="submit" :disabled="busy">Save patient</AppButton>
      </form>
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
  margin: var(--space-md) 0 var(--space-lg);
}

form {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  max-width: var(--card-width);
}

fieldset {
  display: flex;
  gap: var(--space-md);
  margin: 0;
  padding: 0;
  border: 0;
}

legend {
  margin-bottom: var(--space-xs);
  font-weight: var(--label-weight);
}

.error {
  color: var(--color-destructive);
}
</style>
