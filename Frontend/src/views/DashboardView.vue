<script setup>
<<<<<<< HEAD
// Page container: owns the data, the API calls and the date. The pieces on screen
// live in ./dashComponent and only get props / send events.
import { computed, onMounted, reactive, ref } from 'vue'
import { dashboardApi } from '../api/endpoints'
import { useAuth } from '../stores/auth'
import './dashComponent/dashboard.css'
import DashHeader from './dashComponent/DashHeader.vue'
import DashKpiCards from './dashComponent/DashKpiCards.vue'
import DashQuickSale from './dashComponent/DashQuickSale.vue'
import DashSalesTable from './dashComponent/DashSalesTable.vue'
import DashWithdrawals from './dashComponent/DashWithdrawals.vue'
import { displayDate as formatDate, shiftDate, todayStr } from './dashComponent/format'

const auth = useAuth()
const can = (action) => auth.can(`dashboard.${action}`)

// ─── Date navigation ──────────────────────────────────────────────────────
const date = ref(todayStr())
const isToday = computed(() => date.value === todayStr())
const displayDate = computed(() => formatDate(date.value))

function go(d) { date.value = d; load() }
const prevDay = () => go(shiftDate(date.value, -1))
const nextDay = () => { const n = shiftDate(date.value, 1); if (n <= todayStr()) go(n) }
const goToday = () => go(todayStr())

// ─── Dashboard data ───────────────────────────────────────────────────────
const data = ref(null)
const error = ref('')

const prices = computed(() => data.value?.priceTiers || []) // quick-sale buttons
const sales = computed(() => data.value?.todaySales || data.value?.sales || [])
const withdrawals = computed(() => data.value?.withdrawals || [])
const totalCups = computed(() => data.value?.totalCupSold || 0)
const totalIncome = computed(() => data.value?.dailyIncome || 0)
const totalWithdrawn = computed(() => data.value?.totalWithdrawnToday || 0)

async function load() {
=======
import { computed, onMounted, ref } from 'vue'
import { dashboardApi } from '../api/endpoints'

const today = new Date().toISOString().slice(0, 10)
const date = ref(today)
const data = ref(null)
const loading = ref(false)
const error = ref('')

const riel = (n) => Math.round(Number(n) || 0).toLocaleString('en-US')
const usd = (n) => '$' + ((Number(n) || 0) / 4000).toFixed(2)

const sales = computed(() => data.value?.todaySales || data.value?.sales || [])
const withdrawals = computed(() => data.value?.withdrawals || [])
const unit = (s) => s.unitPrice || s.currentPriceRiel || s.price?.priceRiel || 0
const total = (s) => s.total ?? s.totalPrice ?? unit(s) * s.quantity

async function load() {
  loading.value = true
>>>>>>> e663cbd55451cd5496bc7426d0d23baed4036f33
  error.value = ''
  try {
    data.value = await dashboardApi.get(date.value)
  } catch (e) {
    error.value = e.message
<<<<<<< HEAD
  }
}

// ─── Sales ────────────────────────────────────────────────────────────────
const saleError = ref('')
const saleLoading = ref(false)

async function quickSale(price) {
  if (!can('create')) return
  saleError.value = ''
  saleLoading.value = true
  try {
    await dashboardApi.addSale({ priceId: price.id, quantity: 1, saleDate: date.value })
    await load()
  } catch (e) {
    saleError.value = e.message
  } finally {
    saleLoading.value = false
  }
}

async function adjustSale(sale, delta) {
  if (!can('update')) return
  const newQty = (sale.quantity || 1) + delta
  if (newQty < 1) return
  try {
    await dashboardApi.updateSale(sale.id, newQty)
    await load()
  } catch (e) { error.value = e.message }
}

async function deleteSale(sale) {
  if (!can('delete') || !confirm('Delete this sale record?')) return
  try {
    await dashboardApi.deleteSale(sale.id)
    await load()
  } catch (e) { error.value = e.message }
}

// ─── Withdrawals ──────────────────────────────────────────────────────────
const wForm = reactive({ amount: '', reason: '' })
const wEditingId = ref(null)
const wError = ref('')
const wSaving = ref(false)

function resetWithdrawal() {
  wEditingId.value = null
  wForm.amount = ''
  wForm.reason = ''
  wError.value = ''
}
function editWithdrawal(w) {
  wEditingId.value = w.id
  wForm.amount = w.amount
  wForm.reason = w.reason
  wError.value = ''
}

async function saveWithdrawal() {
  if (!wForm.amount || !String(wForm.reason).trim()) { wError.value = 'Amount and reason are required.'; return }
  wError.value = ''
  wSaving.value = true
  const dto = { amount: Number(wForm.amount), reason: String(wForm.reason).trim(), date: date.value }
  try {
    if (wEditingId.value) await dashboardApi.updateWithdrawal(wEditingId.value, dto)
    else await dashboardApi.addWithdrawal(dto)
    resetWithdrawal()
    await load()
  } catch (e) {
    wError.value = e.message
  } finally {
    wSaving.value = false
  }
}

async function deleteWithdrawal(w) {
  if (!can('delete') || !confirm('Delete this withdrawal?')) return
  try {
    await dashboardApi.deleteWithdrawal(w.id)
    if (wEditingId.value === w.id) resetWithdrawal()
    await load()
  } catch (e) { error.value = e.message }
}

=======
  } finally {
    loading.value = false
  }
}
>>>>>>> e663cbd55451cd5496bc7426d0d23baed4036f33
onMounted(load)
</script>

<template>
<<<<<<< HEAD
  <div v-if="error" class="db-alert">{{ error }}</div>

  <DashHeader :display-date="displayDate" :is-today="isToday" @prev="prevDay" @next="nextDay" @today="goToday" />

  <DashKpiCards :display-date="displayDate" :cups="totalCups" :income="totalIncome" :withdrawn="totalWithdrawn" />

  <div class="db-card">
    <DashQuickSale v-if="can('create') && prices.length" :prices="prices" :disabled="saleLoading" :error="saleError" @sale="quickSale" />
    <DashSalesTable :sales="sales" :can-update="can('update')" :can-delete="can('delete')" @adjust="adjustSale" @remove="deleteSale" />
  </div>

  <DashWithdrawals
    v-model:amount="wForm.amount"
    v-model:reason="wForm.reason"
    :withdrawals="withdrawals"
    :label="isToday ? 'Today' : displayDate"
    :can-create="can('create')"
    :can-update="can('update')"
    :can-delete="can('delete')"
    :saving="wSaving"
    :editing="Boolean(wEditingId)"
    :error="wError"
    @save="saveWithdrawal"
    @cancel="resetWithdrawal"
    @edit="editWithdrawal"
    @remove="deleteWithdrawal"
  />
=======
  <div class="page-head">
    <h2>Daily overview</h2>
    <div style="display: flex; gap: 8px; align-items: center">
      <input v-model="date" type="date" :max="today" style="width: auto" @change="load" />
      <button class="btn light" :disabled="loading" @click="load">Refresh</button>
    </div>
  </div>

  <div v-if="error" class="alert error">{{ error }}</div>
  <div v-if="loading && !data" class="card empty">Loading…</div>

  <template v-if="data">
    <div class="grid-stats">
      <div class="card stat">
        <div class="label">Cups sold</div>
        <div class="value">{{ data.totalCupSold || 0 }}</div>
      </div>
      <div class="card stat">
        <div class="label">Income</div>
        <div class="value">{{ riel(data.dailyIncome) }} ៛</div>
        <div class="sub muted">{{ usd(data.dailyIncome) }}</div>
      </div>
      <div class="card stat">
        <div class="label">Withdrawn</div>
        <div class="value">{{ riel(data.totalWithdrawnToday) }} ៛</div>
        <div class="sub muted">{{ usd(data.totalWithdrawnToday) }}</div>
      </div>
    </div>

    <div class="card" style="margin-bottom: 18px">
      <h3 style="margin-bottom: 10px">Sales</h3>
      <div v-if="!sales.length" class="empty">No sales recorded.</div>
      <div v-else class="table-wrap">
        <table>
          <thead><tr><th>Unit price</th><th>Qty</th><th>Total</th></tr></thead>
          <tbody>
            <tr v-for="(s, i) in sales" :key="s.id ?? i">
              <td>{{ riel(unit(s)) }} ៛</td>
              <td>{{ s.quantity }}</td>
              <td><strong>{{ riel(total(s)) }} ៛</strong></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <h3 style="margin-bottom: 10px">Withdrawals</h3>
      <div v-if="!withdrawals.length" class="empty">No withdrawals.</div>
      <div v-else class="table-wrap">
        <table>
          <thead><tr><th>Amount</th><th>Reason</th></tr></thead>
          <tbody>
            <tr v-for="(w, i) in withdrawals" :key="w.id ?? i">
              <td style="color: #c8553a; font-weight: 700">{{ riel(w.amount) }} ៛</td>
              <td>{{ w.reason }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </template>
>>>>>>> e663cbd55451cd5496bc7426d0d23baed4036f33
</template>
