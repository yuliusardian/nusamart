<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/authStore'

const router = useRouter()
const auth = useAuthStore()

const username = ref('')
const password = ref('')

async function onSubmit(): Promise<void> {
  if (!username.value.trim() || !password.value) return
  const ok = await auth.login({
    username: username.value.trim(),
    password: password.value,
  })
  if (ok) {
    await router.replace({ name: 'dashboard' })
  }
}
</script>

<template>
  <main class="min-h-screen flex items-center justify-center px-4 py-8 bg-slate-50">
    <section class="w-full max-w-sm bg-white border border-slate-200 rounded-xl shadow-xs p-6">
      <header class="mb-6">
        <div class="inline-flex items-center gap-2 text-emerald-700 font-semibold text-sm mb-1">
          <span class="w-2.5 h-2.5 rounded-full bg-emerald-600" aria-hidden="true"></span>
          NusaMart Internal
        </div>
        <h1 class="text-xl font-bold text-slate-900">Store Portal</h1>
        <p class="text-sm text-slate-600 mt-1">
          Sign in with your personal account to view verified daily net revenue.
        </p>
      </header>

      <div
        v-if="auth.error"
        role="alert"
        class="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
      >
        {{ auth.error }}
      </div>

      <form class="space-y-4" @submit.prevent="onSubmit">
        <div>
          <label for="username" class="block text-sm font-medium text-slate-700 mb-1">
            Username
          </label>
          <input
            id="username"
            v-model="username"
            type="text"
            autocomplete="username"
            required
            placeholder="e.g. manager.s017 or finance"
            class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <div>
          <label for="password" class="block text-sm font-medium text-slate-700 mb-1">
            Password
          </label>
          <input
            id="password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            required
            class="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>

        <button
          type="submit"
          :disabled="auth.loading"
          class="w-full rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors cursor-pointer"
        >
          {{ auth.loading ? 'Signing in...' : 'Sign in' }}
        </button>
      </form>

      <p class="mt-5 text-xs text-slate-500 leading-relaxed">
        Access is scoped to your assigned role and store. Do not share credentials.
      </p>
    </section>
  </main>
</template>
