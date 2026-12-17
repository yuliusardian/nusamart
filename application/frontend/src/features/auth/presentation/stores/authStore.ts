import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { authRepository } from '../../data/AuthApiRepository'
import type { AuthUser, LoginCredentials } from '../../domain/AuthUser'

const TOKEN_STORAGE_KEY = 'nusamart_access_token'
const USER_STORAGE_KEY = 'nusamart_user'

function loadStoredUser(): AuthUser | null {
  try {
    const raw = sessionStorage.getItem(USER_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as AuthUser) : null
  } catch {
    return null
  }
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(sessionStorage.getItem(TOKEN_STORAGE_KEY))
  const user = ref<AuthUser | null>(loadStoredUser())
  const loading = ref(false)
  const error = ref<string | null>(null)

  const isAuthenticated = computed(() => Boolean(token.value && user.value))
  const isFinance = computed(() => user.value?.role === 'finance')
  const isStoreManager = computed(() => user.value?.role === 'store_manager')

  async function login(credentials: LoginCredentials): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const result = await authRepository.login(credentials)
      token.value = result.accessToken
      user.value = result.user
      sessionStorage.setItem(TOKEN_STORAGE_KEY, result.accessToken)
      sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(result.user))
      return true
    } catch (err) {
      error.value = err instanceof Error ? err.message : 'Login failed'
      return false
    } finally {
      loading.value = false
    }
  }

  async function refreshProfile(): Promise<void> {
    if (!token.value) return
    try {
      const profile = await authRepository.me()
      user.value = profile
      sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile))
    } catch {
      logout()
    }
  }

  function logout(): void {
    token.value = null
    user.value = null
    error.value = null
    sessionStorage.removeItem(TOKEN_STORAGE_KEY)
    sessionStorage.removeItem(USER_STORAGE_KEY)
  }

  return {
    token,
    user,
    loading,
    error,
    isAuthenticated,
    isFinance,
    isStoreManager,
    login,
    refreshProfile,
    logout,
  }
})
