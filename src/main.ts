import { createApp } from 'vue'
import { createAdapter } from './adapters'
import { adapterKey } from './adapters/DataAdapter'
import App from './App.vue'
import { createAppRouter } from './router'
import './styles/tokens.css'
import './styles/base.css'
import './styles/print.css'

createAdapter().then((adapter) => createApp(App).use(createAppRouter()).provide(adapterKey, adapter).mount('#app'))
