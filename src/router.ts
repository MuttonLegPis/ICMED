// Memory history, so a webview reload always asks for the session again.
import { createMemoryHistory, createRouter } from 'vue-router'
import CaseFileView from './views/CaseFileView.vue'
import HomeView from './views/HomeView.vue'
import LoginView from './views/LoginView.vue'
import PatientFormView from './views/PatientFormView.vue'
import SettingsView from './views/SettingsView.vue'
import SetupView from './views/SetupView.vue'
import StartupErrorView from './views/StartupErrorView.vue'
import TrashView from './views/TrashView.vue'

export function createAppRouter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      // Where memory history starts, before the session is known.
      { path: '/', component: { render: () => null } },
      { path: '/setup', name: 'setup', component: SetupView },
      { path: '/login', name: 'login', component: LoginView },
      { path: '/home', name: 'home', component: HomeView },
      { path: '/patients/new', name: 'patient-new', component: PatientFormView },
      { path: '/patients/:id', name: 'patient', component: CaseFileView },
      { path: '/patients/:id/edit', name: 'patient-edit', component: PatientFormView },
      { path: '/trash', name: 'trash', component: TrashView },
      { path: '/settings', name: 'settings', component: SettingsView },
      { path: '/startup-error', name: 'startup-error', component: StartupErrorView },
    ],
  })
  // The window keeps its scroll between screens. Each starts at the top, before it is drawn;
  // Home then scrolls back to its own place after a return.
  router.afterEach((_to, _from, failure) => {
    // A refused leave stays on the screen, so it keeps its place.
    if (!failure) window.scrollTo(0, 0)
  })
  return router
}
