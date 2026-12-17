import '@/assets/main.css'
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { configureApiClient } from '@/core/http/apiClient'
import { useAuthStore } from '@/features/auth/presentation/stores/authStore'
import App from './App.vue'
import router from './router'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)

const authStore = useAuthStore(pinia)
configureApiClient({
  getToken: () => authStore.token,
  onUnauthorized: () => {
    authStore.logout()
    if (router.currentRoute.value.name !== 'login') {
      void router.replace({ name: 'login' })
    }
  },
})

app.mount('#app')
