<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { formatBusinessDate, formatIdr, formatNumber } from '@/core/utils/format'
import { useAuthStore } from '@/features/auth/presentation/stores/authStore'
import { useDailySales } from '../composables/useDailySales'

const router = useRouter()
const auth = useAuthStore()
const sales = useDailySales({ canFilterByStore: auth.isFinance })

const totalPages = computed(() => sales.pagination.value.totalPages)

const roleLabel = computed(() => {
  if (auth.isFinance) return 'Finance — All Stores'
  const sid = auth.user?.storeId ?? ''
  const sname = auth.user?.storeName ? ` ${auth.user.storeName}` : ''
  const tz = auth.user?.timezone ? ` (${auth.user.timezone})` : ''
  return `Store Manager — ${sid}${sname}${tz}`
})

async function handleSignOut(): Promise<void> {
  auth.logout()
  await router.replace({ name: 'login' })
}

onMounted(async () => {
  if (auth.isFinance) {
    void sales.fetchStores()
  }
  await sales.fetchSales()
})
</script>

<template>
  <div class="min-h-screen bg-slate-50">
    <!-- Compact Top Bar -->
    <header class="bg-white border-b border-slate-200 sticky top-0 z-10">
      <div class="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="text-base font-bold text-slate-900 truncate">NusaMart Store Portal</div>
          <div class="text-xs text-slate-600 truncate">{{ roleLabel }}</div>
        </div>
        <button
          type="button"
          class="shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
          @click="handleSignOut"
        >
          Sign out
        </button>
      </div>
    </header>

    <main class="max-w-5xl mx-auto px-4 py-4 space-y-4">
      <!-- KPI Summary -->
      <section class="grid grid-cols-1 sm:grid-cols-3 gap-3" aria-label="Revenue summary">
        <div class="bg-white border border-slate-200 rounded-xl p-4">
          <div class="text-xs font-medium text-slate-500 uppercase tracking-wide">
            Net Revenue (Ex-VAT)
          </div>
          <div class="mt-1 text-xl font-bold text-slate-900 tabular-nums">
            {{ formatIdr(sales.summary.value.totalNetRevenueIdr) }}
          </div>
          <div class="mt-1 text-xs text-slate-500">
            {{ formatNumber(sales.summary.value.rowCount) }} store-days
            <span v-if="auth.isFinance">
              across {{ formatNumber(sales.summary.value.storeCount) }} stores
            </span>
          </div>
        </div>

        <div class="bg-white border border-slate-200 rounded-xl p-4">
          <div class="text-xs font-medium text-slate-500 uppercase tracking-wide">In-Store POS</div>
          <div class="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
            {{ formatIdr(sales.summary.value.totalPosNetRevenueIdr) }}
          </div>
          <div class="mt-1 text-xs text-slate-500">After discounts, returns &amp; ex-VAT</div>
        </div>

        <div class="bg-white border border-slate-200 rounded-xl p-4">
          <div class="text-xs font-medium text-slate-500 uppercase tracking-wide">Online Orders</div>
          <div class="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
            {{ formatIdr(sales.summary.value.totalOnlineNetRevenueIdr) }}
          </div>
          <div class="mt-1 text-xs text-slate-500">Store-local business date, net of refunds</div>
        </div>
      </section>

      <!-- Filters & Export -->
      <section class="bg-white border border-slate-200 rounded-xl p-4">
        <form
          class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
          @submit.prevent="sales.applyFilters()"
        >
          <div>
            <label for="filter-from" class="block text-xs font-medium text-slate-700 mb-1">
              From date
            </label>
            <input
              id="filter-from"
              v-model="sales.filters.from"
              type="date"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            />
          </div>

          <div>
            <label for="filter-to" class="block text-xs font-medium text-slate-700 mb-1">
              To date
            </label>
            <input
              id="filter-to"
              v-model="sales.filters.to"
              type="date"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            />
          </div>

          <div v-if="auth.isFinance">
            <label for="filter-store" class="block text-xs font-medium text-slate-700 mb-1">
              Store
            </label>
            <select
              id="filter-store"
              v-model="sales.filters.storeId"
              class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">All stores</option>
              <option v-for="s in sales.stores.value" :key="s.storeId" :value="s.storeId">
                {{ s.storeId }} — {{ s.storeName }} ({{ s.timezone }})
              </option>
            </select>
          </div>

          <div class="flex flex-wrap gap-2">
            <button
              type="submit"
              :disabled="sales.loading.value"
              class="flex-1 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              {{ sales.loading.value ? 'Loading...' : 'Apply' }}
            </button>
            <button
              type="button"
              :disabled="sales.exporting.value"
              title="Export standard 3-column ledger CSV (daily_sales.csv)"
              class="rounded-lg border border-emerald-700 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-60 cursor-pointer"
              @click="sales.exportCsv('standard')"
            >
              {{ sales.exporting.value ? 'Exporting...' : 'Export CSV' }}
            </button>
            <button
              type="button"
              :disabled="sales.exporting.value"
              title="Export detailed CSV with store name, timezone, POS and Online split"
              class="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60 cursor-pointer"
              @click="sales.exportCsv('detailed')"
            >
              Detailed
            </button>
          </div>
        </form>
      </section>

      <!-- Error Banner -->
      <div
        v-if="sales.error.value"
        role="alert"
        class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-center justify-between gap-3"
      >
        <span>{{ sales.error.value }}</span>
        <button
          type="button"
          class="shrink-0 rounded border border-red-300 px-2.5 py-1 text-xs font-medium hover:bg-red-100 cursor-pointer"
          @click="sales.fetchSales()"
        >
          Retry
        </button>
      </div>

      <!-- Daily Sales Table -->
      <section class="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse text-sm">
            <thead>
              <tr class="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
                <th class="px-4 py-3">Date</th>
                <th v-if="auth.isFinance" class="px-4 py-3">Store</th>
                <th class="px-4 py-3 text-right hidden sm:table-cell">POS (IDR)</th>
                <th class="px-4 py-3 text-right hidden sm:table-cell">Online (IDR)</th>
                <th class="px-4 py-3 text-right">Net Revenue (IDR)</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr v-if="sales.loading.value && sales.items.value.length === 0">
                <td :colspan="auth.isFinance ? 5 : 4" class="px-4 py-8 text-center text-slate-500">
                  Loading daily sales...
                </td>
              </tr>
              <tr v-else-if="sales.items.value.length === 0">
                <td :colspan="auth.isFinance ? 5 : 4" class="px-4 py-8 text-center text-slate-500">
                  No daily sales records for the selected range.
                </td>
              </tr>
              <tr
                v-for="row in sales.items.value"
                :key="`${row.storeId}-${row.businessDate}`"
                class="hover:bg-slate-50"
              >
                <td class="px-4 py-3 whitespace-nowrap font-medium text-slate-900">
                  {{ formatBusinessDate(row.businessDate) }}
                </td>
                <td v-if="auth.isFinance" class="px-4 py-3 whitespace-nowrap text-slate-700">
                  <span class="font-medium">{{ row.storeId }}</span>
                  <span v-if="row.storeName" class="text-slate-500 hidden md:inline">
                    — {{ row.storeName }}
                  </span>
                </td>
                <td class="px-4 py-3 text-right tabular-nums text-slate-600 hidden sm:table-cell">
                  {{ formatNumber(row.posNetRevenueIdr) }}
                </td>
                <td class="px-4 py-3 text-right tabular-nums text-slate-600 hidden sm:table-cell">
                  {{ formatNumber(row.onlineNetRevenueIdr) }}
                </td>
                <td class="px-4 py-3 text-right tabular-nums font-semibold text-slate-900">
                  {{ formatNumber(row.netRevenueIdr) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Compact Pagination -->
        <footer
          v-if="sales.pagination.value.totalItems > sales.filters.pageSize"
          class="border-t border-slate-200 px-4 py-3 flex items-center justify-between text-xs text-slate-600"
        >
          <span>Page {{ sales.filters.page }} of {{ totalPages }}</span>
          <div class="flex gap-2">
            <button
              type="button"
              :disabled="sales.filters.page <= 1 || sales.loading.value"
              class="rounded border border-slate-300 px-3 py-1.5 font-medium disabled:opacity-40 cursor-pointer"
              @click="sales.setPage(sales.filters.page - 1)"
            >
              Prev
            </button>
            <button
              type="button"
              :disabled="sales.filters.page >= totalPages || sales.loading.value"
              class="rounded border border-slate-300 px-3 py-1.5 font-medium disabled:opacity-40 cursor-pointer"
              @click="sales.setPage(sales.filters.page + 1)"
            >
              Next
            </button>
          </div>
        </footer>
      </section>
    </main>
  </div>
</template>
