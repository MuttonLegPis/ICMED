// Memory history, so a webview reload always asks for the session again.
import { createMemoryHistory, createRouter } from 'vue-router'
import HomeView from './views/HomeView.vue'
import LoginView from './views/LoginView.vue'
import SetupView from './views/SetupView.vue'
import StartupErrorView from './views/StartupErrorView.vue'

export const createAppRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      // Where memory history starts, before the session is known.
      { path: '/', component: { render: () => null } },
      { path: '/setup', name: 'setup', component: SetupView },
      { path: '/login', name: 'login', component: LoginView },
      { path: '/home', name: 'home', component: HomeView },
      { path: '/startup-error', name: 'startup-error', component: StartupErrorView },
    ],
  })
