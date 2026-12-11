<template>
  <div class="space-y-8">
    <!-- Top Hero Section (Scale Sovereign Regal Theme) -->
    <div class="relative overflow-hidden rounded-3xl bg-gradient-to-r from-purple-900/30 via-indigo-900/20 to-slate-900/40 border border-purple-500/30 p-6 md:p-8 shadow-sm">
      <div class="relative z-10 max-w-3xl space-y-3">
        <div class="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/30 text-purple-700 dark:text-purple-300 text-xs font-mono uppercase tracking-wider font-semibold">
          <span>👑 Scale Sovereign Studio Engine</span>
        </div>
        <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Universal Anti-Slop Studio
        </h1>
        <p class="text-slate-600 dark:text-slate-400 text-sm sm:text-base leading-relaxed">
          Manage original webtoon franchises, draft mathematically sound 4-act scripts, generate 1-click Midjourney/Fooocus prompt matrices, and render free Edge-TTS voiceovers.
        </p>

        <div class="pt-4 flex flex-wrap gap-3">
          <div class="flex items-center space-x-2 text-xs font-mono text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-sm">
            <span class="w-2 h-2 rounded-full bg-purple-500"></span>
            <span>Triple-Archetype Engine Active</span>
          </div>
          <div class="flex items-center space-x-2 text-xs font-mono text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-sm">
            <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>$5,000 EXP Re-Indexing Active</span>
          </div>
          <div class="flex items-center space-x-2 text-xs font-mono text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-sm">
            <span class="w-2 h-2 rounded-full bg-amber-500"></span>
            <span>200 CON Durability Law Enforced</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Franchises & Series Grid -->
    <div class="space-y-4">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-xl font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <Film class="w-5 h-5 text-purple-600 dark:text-purple-400" />
            <span>Active Franchises</span>
          </h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">Isolated story repositories inheriting the universal engine</p>
        </div>
        <button
          type="button"
          @click="showPrunedSeries = !showPrunedSeries"
          class="px-3 py-1.5 rounded-xl text-xs font-mono font-semibold border transition flex items-center space-x-1.5 cursor-pointer"
          :class="showPrunedSeries
            ? 'bg-purple-600 text-white border-purple-500 shadow-sm'
            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-purple-500/50'"
        >
          <span>{{ showPrunedSeries ? `Hide Pruned Series (${prunedFranchisesCount})` : `Show Pruned Series (${prunedFranchisesCount})` }}</span>
        </button>
      </div>

      <div v-if="loading" class="text-center py-12 text-slate-500 font-mono">
        Scanning /01_Franchises/ directory...
      </div>

      <div v-else-if="visibleFranchises.length === 0" class="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-500">
        No active franchises found. Click "Show Pruned Series" to view archived or planning franchises.
      </div>

      <div v-else class="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-6">
        <div 
          v-for="item in visibleFranchises" 
          :key="item.id"
          class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-500/50 dark:hover:border-purple-500/40 rounded-2xl p-6 transition-all duration-200 hover:shadow-lg flex flex-col justify-between group shadow-sm"
        >
          <div class="space-y-4">
            <div class="flex items-start justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-xs font-mono px-2.5 py-1 rounded bg-purple-50 dark:bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/30 uppercase font-bold">
                  {{ item.format || (item.bibleDirectives?.format?.includes('16:9') ? 'Format 2: 16:9 Landscape' : 'Format 1: 9:16 Webtoon') }}
                </span>
                <span
                  v-if="item.tracker?.status === 'DROPPED'"
                  class="text-xs font-mono px-2.5 py-1 rounded bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 uppercase font-bold"
                >
                  Dropped
                </span>
                <span
                  v-else-if="item.tracker?.status === 'COMPLETED'"
                  class="text-xs font-mono px-2.5 py-1 rounded bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-200 dark:border-sky-500/30 uppercase font-bold"
                >
                  Completed
                </span>
                <span
                  v-else-if="item.tracker?.status === 'PLANNING'"
                  class="text-xs font-mono px-2.5 py-1 rounded bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30 uppercase font-bold"
                >
                  Planning
                </span>
              </div>
              <span class="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">{{ item.episodes.length }} Episode{{ item.episodes.length === 1 ? '' : 's' }}</span>
            </div>

            <div>
              <h3 class="text-lg font-bold text-slate-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                {{ formatSeriesTitle(item) }}
              </h3>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                {{ item.characterAnchor || 'Universal character prompt seed configured.' }}
              </p>
            </div>

            <!-- Tracker Upload Cadence Badge -->
            <div v-if="item.tracker" class="flex flex-wrap items-center gap-2 pt-1">
              <span
                class="inline-flex items-center space-x-1.5 text-[11px] font-mono px-2.5 py-1 rounded-lg border font-semibold"
                :class="getUploadBadgeClass(item.tracker)"
              >
                <Clock class="w-3 h-3 shrink-0" />
                <span>{{ formatUploadLabel(item.tracker) }}</span>
              </span>
            </div>
          </div>

          <div class="pt-6">
            <router-link 
              :to="`/franchises/${item.id}`"
              class="w-full py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 active:scale-95 text-white text-xs font-semibold flex items-center justify-center space-x-2 transition-all shadow-md shadow-purple-900/20"
            >
              <span>Enter Series Workspace</span>
              <ArrowRight class="w-3.5 h-3.5" />
            </router-link>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { Film, ArrowRight, Clock } from 'lucide-vue-next'

const franchises = ref([])
const loading = ref(true)
const showPrunedSeries = ref(false)

const isPrunedSeries = (item) => {
  const status = String(item?.tracker?.status || 'ACTIVE').toUpperCase()
  return status !== 'ACTIVE'
}

const prunedFranchisesCount = computed(() => franchises.value.filter(isPrunedSeries).length)

const visibleFranchises = computed(() => {
  if (showPrunedSeries.value) return franchises.value
  return franchises.value.filter(item => !isPrunedSeries(item))
})

const formatSeriesTitle = (item) => {
  const match = String(item.id || '').match(/^Series_0*(\d+)/i)
  if (!match) return item.name
  const seriesNum = Number(match[1])
  if (new RegExp(`^Series\\s+0*${seriesNum}\\b`, 'i').test(item.name || '')) {
    return item.name
  }
  return `Series ${seriesNum} - ${item.name}`
}

const getUploadBadgeClass = (tracker) => {
  if (!tracker) return 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
  if (tracker.urgency === 'up_to_date') {
    return 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/30'
  }
  if (tracker.urgency === 'nearly_overdue') {
    return 'bg-orange-50 dark:bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-200 dark:border-orange-500/30'
  }
  if (tracker.urgency === 'overdue') {
    return 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 border-red-200 dark:border-red-500/30'
  }
  return 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
}

const formatUploadLabel = (tracker) => {
  if (!tracker?.lastUploadDate) return 'Last upload: Never'
  const dateOnly = String(tracker.lastUploadDate).split(' ')[0]
  const dt = new Date(`${dateOnly}T12:00:00`)
  const prettyDate = isNaN(dt.getTime())
    ? dateOnly
    : dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  if (tracker.status !== 'ACTIVE' || tracker.daysSinceUpload === null || tracker.daysSinceUpload === undefined) {
    return `Last upload: ${prettyDate}`
  }
  return `Last upload: ${prettyDate} (${tracker.daysSinceUpload}d ago)`
}

const fetchFranchises = async () => {
  try {
    const res = await fetch('/api/franchises')
    franchises.value = await res.json()
  } catch (err) {
    console.error('Failed to load franchises:', err)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  fetchFranchises()
})
</script>
