<template>
  <div v-if="franchise" class="space-y-6">
    <!-- Toast Notification Overlay -->
    <transition
      enter-active-class="transform transition ease-out duration-200"
      enter-from-class="translate-y-2 opacity-0 sm:translate-y-0 sm:translate-x-2"
      enter-to-class="translate-y-0 opacity-100 sm:translate-x-0"
      leave-active-class="transition ease-in duration-150"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div 
        v-if="toast.show" 
        class="fixed bottom-6 right-6 z-50 flex items-center space-x-3 p-4 rounded-2xl shadow-2xl border backdrop-blur-md max-w-md bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
      >
        <div class="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 shrink-0">
          <Check class="w-4 h-4" />
        </div>
        <div class="flex-1 min-w-0">
          <h4 class="text-xs font-bold font-mono uppercase tracking-wider text-slate-900 dark:text-white">{{ toast.title }}</h4>
          <p class="text-xs text-slate-600 dark:text-slate-400 mt-0.5 truncate">{{ toast.message }}</p>
        </div>
        <button 
          @click="toast.show = false"
          class="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition cursor-pointer"
        >
          <X class="w-4 h-4" />
        </button>
      </div>
    </transition>

    <!-- Header Back Navigation & Series Identity -->
    <div class="flex items-center justify-between">
      <router-link 
        to="/" 
        class="inline-flex items-center space-x-2 text-xs font-mono text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 transition-colors"
      >
        <ArrowLeft class="w-4 h-4" />
        <span>Back to Franchise Hub</span>
      </router-link>
      <div class="flex items-center space-x-2">
        <span class="text-xs font-mono px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/30 uppercase font-semibold">
          {{ franchise.folder }}
        </span>
        <span class="text-xs font-mono px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 font-bold flex items-center space-x-1">
          <span>🔒</span>
          <span>{{ franchise.format || (franchise.bibleDirectives?.format?.includes('16:9') ? 'Format 2: 16:9 Landscape' : 'Format 1: 9:16 Webtoon') }}</span>
        </span>
      </div>
    </div>

    <!-- Franchise Overview Banner -->
    <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 relative overflow-hidden shadow-sm">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="space-y-2 max-w-3xl">
          <div class="flex items-center space-x-2 text-xs font-mono text-purple-600 dark:text-purple-400 font-semibold uppercase">
            <Sparkles class="w-4 h-4" />
            <span>Franchise Command Center</span>
          </div>
          <h1 class="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {{ franchise.name }}
          </h1>
          <p class="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
            Centralized hub for Character & Prop DNA vaults, multi-episode movie compilation, and YouTube packaging launchpads.
          </p>
        </div>

        <div class="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <!-- Quick Obtain Episode 1 Action (Direct Master MP4 Download) -->
          <a 
            v-if="episode1?.hasCompiledVideo"
            :href="`/api/episodes/${franchise.folder || $route.params.id}/${episode1.id}/video-stream?file=01_Episode_Master_1080p.mp4&download=1`"
            :download="`${franchise.folder}_${episode1.id}_Master_1080p.mp4`"
            class="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold font-mono flex items-center space-x-2 shadow-md shadow-purple-900/20 transition cursor-pointer hover:scale-[1.02] shrink-0"
            title="Download Episode 1 Master Video (1080p MP4)"
          >
            <Download class="w-4 h-4 text-purple-200" />
            <span>Download Episode 1 ({{ episode1.videoSizeFormatted || '1080p' }})</span>
          </a>

          <div class="flex items-center space-x-2 bg-slate-50 dark:bg-slate-950 p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-mono">
            <span class="text-slate-500">Total Episodes:</span>
            <span class="font-bold text-purple-600 dark:text-purple-400">{{ franchise.episodes?.length || 0 }}</span>
            <span class="text-slate-300 dark:text-slate-700">•</span>
            <span class="text-slate-500">Vault Models:</span>
            <span class="font-bold text-amber-600 dark:text-amber-400">{{ models.length }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Top-Level Franchise Navigation Tabs -->
    <div class="flex items-center space-x-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
      <button 
        @click="activeTab = 'bible'"
        class="px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-2 transition cursor-pointer shrink-0"
        :class="activeTab === 'bible' 
          ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/20' 
          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-indigo-600 dark:hover:text-indigo-400'"
      >
        <BookOpen class="w-4 h-4" />
        <span>0. Series Bible &amp; Roadmap</span>
      </button>

      <button 
        @click="activeTab = 'episodes'"
        class="px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-2 transition cursor-pointer shrink-0"
        :class="activeTab === 'episodes' 
          ? 'bg-purple-600 text-white shadow-md shadow-purple-900/20' 
          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'"
      >
        <Layers class="w-4 h-4" />
        <span>1. Episodic Pipeline ({{ availableEpisodes.length }})</span>
      </button>

      <button 
        @click="activeTab = 'vault'"
        class="px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-2 transition cursor-pointer shrink-0"
        :class="activeTab === 'vault' 
          ? 'bg-amber-600 text-white shadow-md shadow-amber-900/20' 
          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-amber-600 dark:hover:text-amber-400'"
      >
        <Crown class="w-4 h-4" />
        <span>2. Character & Item Vault ({{ models.length }})</span>
      </button>

      <button 
        @click="activeTab = 'compiler'"
        class="px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-2 transition cursor-pointer shrink-0"
        :class="activeTab === 'compiler' 
          ? 'bg-purple-600 text-white shadow-md shadow-purple-900/20' 
          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'"
      >
        <Film class="w-4 h-4" />
        <span>3. Multi-Episode Master Compiler</span>
      </button>

      <button 
        @click="activeTab = 'youtube'"
        class="px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center space-x-2 transition cursor-pointer shrink-0"
        :class="activeTab === 'youtube' 
          ? 'bg-rose-600 text-white shadow-md shadow-rose-900/20' 
          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-rose-600 dark:hover:text-rose-400'"
      >
        <Youtube class="w-4 h-4" :class="activeTab === 'youtube' ? 'text-white' : 'text-rose-500'" />
        <span>4. YouTube Launchpad & Release Kit</span>
      </button>
    </div>

    <!-- TAB 0: SERIES BIBLE & NARRATIVE ACT ROADMAP -->
    <div v-if="activeTab === 'bible'" class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div class="flex items-center space-x-2">
            <h2 class="text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
              <BookOpen class="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <span>Series Bible &amp; Multi-Episode Act Roadmap</span>
            </h2>
            <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 font-bold border border-indigo-200 dark:border-indigo-800">
              Anti-Improvisation Gate
            </span>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Master franchise worldbuilding lore, progression arithmetic, character DNA anchors, and locked multi-episode narrative arcs.
          </p>
        </div>

        <div class="flex items-center space-x-2">
          <button 
            @click="copyToken(franchise?.bibleContent || '')"
            :disabled="!franchise?.bibleContent"
            class="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 text-xs font-mono text-indigo-600 dark:text-indigo-400 flex items-center space-x-1.5 transition cursor-pointer shadow-xs hover:scale-[1.02] disabled:opacity-50"
            title="Copy entire Series Bible markdown"
          >
            <Copy class="w-3.5 h-3.5" />
            <span>Copy Full Bible Markdown</span>
          </button>
        </div>
      </div>

      <!-- If Bible exists -->
      <div v-if="franchise?.bibleContent" class="space-y-6">
        <!-- Quick Specs Banner -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-1">
            <span class="text-[10px] font-mono uppercase text-slate-400 font-bold">Official Title</span>
            <div class="text-xs font-bold text-slate-900 dark:text-white truncate">{{ franchise?.name }}</div>
          </div>
          <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-1">
            <span class="text-[10px] font-mono uppercase text-slate-400 font-bold">Video Format</span>
            <div class="text-xs font-bold text-slate-900 dark:text-white">{{ franchise?.format || 'Format 1: 9:16 Webtoon' }}</div>
          </div>
          <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-1">
            <span class="text-[10px] font-mono uppercase text-slate-400 font-bold">Lore Verification</span>
            <div class="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center space-x-1">
              <Check class="w-3.5 h-3.5" />
              <span>Series Bible Verified</span>
            </div>
          </div>
          <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-1">
            <span class="text-[10px] font-mono uppercase text-slate-400 font-bold">Master Path</span>
            <div class="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate" title="00_Series_Bible_and_Character_DNA/Series_Bible.md">
              00_Series_Bible.../Series_Bible.md
            </div>
          </div>
        </div>

        <!-- Markdown Document Card -->
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-sm">
          <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div class="flex items-center space-x-2">
              <FileText class="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span class="text-xs font-bold font-mono text-slate-700 dark:text-slate-300">Series_Bible.md (Master Ground Truth)</span>
            </div>
            <span class="text-[10px] font-mono text-slate-400">
              {{ (franchise.bibleContent.length / 1024).toFixed(1) }} KB • Markdown
            </span>
          </div>

          <pre class="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 rounded-xl p-5 text-xs font-mono text-slate-800 dark:text-slate-200 leading-relaxed overflow-x-auto whitespace-pre-wrap max-h-[680px] overflow-y-auto selection:bg-indigo-500 selection:text-white">{{ franchise.bibleContent }}</pre>
        </div>
      </div>

      <!-- Missing Bible Alert -->
      <div v-else class="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-2xl p-8 text-center space-y-3">
        <div class="w-12 h-12 mx-auto rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
          <BookOpen class="w-6 h-6" />
        </div>
        <h3 class="text-sm font-bold text-amber-900 dark:text-amber-200">No Series Bible Found</h3>
        <p class="text-xs text-amber-700 dark:text-amber-300 max-w-md mx-auto leading-relaxed">
          This franchise requires a master <code class="font-mono font-bold">Series_Bible.md</code> inside <code class="font-mono">00_Series_Bible_and_Character_DNA/</code> before episodic scripts and acts can be drafted.
        </p>
      </div>
    </div>

    <!-- TAB 1: EPISODIC PRODUCTION PIPELINE -->
    <div v-if="activeTab === 'episodes'" class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
              <Layers class="w-5 h-5 text-purple-600 dark:text-purple-400" />
              <span>Episodic Production Pipeline</span>
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Individual episode workflows for script drafting, prompt matrix generation, voiceover sync, and 1080p video stitching.
            </p>
          </div>
          <button
            v-if="hiddenPipelineActsCount > 0"
            type="button"
            @click="hideLoggedPipeline = !hideLoggedPipeline"
            class="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-500/50 text-xs font-mono text-slate-600 dark:text-slate-300 transition cursor-pointer"
          >
            {{ hideLoggedPipeline ? `Show Logged/Pruned (${hiddenPipelineActsCount} ${hiddenPipelineActsCount === 1 ? 'Act' : 'Acts'})` : `Hide Logged/Pruned (${hiddenPipelineActsCount} ${hiddenPipelineActsCount === 1 ? 'Act' : 'Acts'})` }}
          </button>
        </div>

      </div>

      <div class="space-y-4">
        <div
          v-for="act in pipelineActs"
          :key="act.actNumber"
          class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm"
        >
          <button
            type="button"
            @click="toggleActAccordion(act.actNumber)"
            class="w-full px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-left bg-slate-50/70 dark:bg-slate-900/80 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition cursor-pointer"
          >
            <div class="flex items-center space-x-3 min-w-0">
              <ChevronDown
                class="w-4 h-4 text-purple-600 dark:text-purple-400 transition-transform duration-200 shrink-0"
                :class="expandedActs.includes(act.actNumber) ? 'rotate-0' : '-rotate-90'"
              />
              <div class="min-w-0">
                <div class="flex items-center space-x-2">
                  <span class="text-sm font-bold text-slate-900 dark:text-white">
                    Act {{ act.actNumber }}
                  </span>
                  <span class="text-xs font-mono text-purple-600 dark:text-purple-400 font-semibold">
                    ({{ act.rangeLabel }})
                  </span>
                </div>
                <p v-if="act.title && act.title !== `Act ${act.actNumber}`" class="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {{ act.title }}
                </p>
              </div>
            </div>

            <div class="flex items-center space-x-2 shrink-0">
              <span class="text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/20">
                {{ act.episodes.length < act.plannedCount ? `${act.episodes.length}/${act.plannedCount} Drafted` : `${act.plannedCount} ${act.plannedCount === 1 ? 'Episode' : 'Episodes'}` }}
              </span>
              <span
                class="text-[11px] font-mono font-bold px-2.5 py-1 rounded-lg border"
                :class="act.compiledCount === act.plannedCount
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-700/50'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'"
              >
                {{ act.compiledCount }}/{{ act.plannedCount }} Compiled
              </span>
            </div>
          </button>

          <div v-if="expandedActs.includes(act.actNumber)" class="p-6 border-t border-slate-100 dark:border-slate-800">
            <div class="grid grid-cols-1 min-[1025px]:grid-cols-2 gap-6">
              <div 
                v-for="ep in act.episodes" 
                :key="ep.id"
                class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6 hover:border-purple-500/50 dark:hover:border-purple-500/40 transition-all duration-200 shadow-sm hover:shadow-lg"
              >
          <div class="flex items-start justify-between gap-4">
            <div>
              <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-bold uppercase">Tier 1: Episode (~20–45 Mins)</span>
              <h3 class="text-lg font-bold text-slate-900 dark:text-white mt-1">{{ ep.name }}</h3>
              <p class="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">{{ ep.id }}</p>
            </div>
            <div class="text-right shrink-0">
              <span v-if="ep.audioDurationFormatted" class="text-xs font-mono font-bold px-2.5 py-1 rounded bg-purple-50 dark:bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/20">
                ⏱️ {{ ep.audioDurationFormatted }}
              </span>
              <span v-else-if="ep.audioCount > 0" class="text-xs font-mono font-bold px-2.5 py-1 rounded bg-purple-50 dark:bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-500/20">
                🎙️ {{ ep.audioCount }} VO Audio Files
              </span>
              <p v-if="ep.sceneCount" class="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-1">{{ ep.sceneCount }} Scenes</p>
            </div>
          </div>

          <!-- Master Video Ready Banner (Direct 1-Click Download) -->
          <div v-if="ep.hasCompiledVideo" class="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-between gap-3">
            <div class="flex items-center space-x-2 text-xs font-mono text-emerald-800 dark:text-emerald-300 font-bold min-w-0 truncate">
              <Check class="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span class="truncate">Master Video Ready ({{ ep.videoSizeFormatted || '1080p' }})</span>
            </div>
            <a 
              :href="`/api/episodes/${franchise.folder || $route.params.id}/${ep.id}/video-stream?file=01_Episode_Master_1080p.mp4&download=1`"
              :download="`${franchise.folder}_${ep.id}_Master_1080p.mp4`"
              class="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold font-mono flex items-center space-x-1.5 shadow-sm transition cursor-pointer hover:scale-[1.02] shrink-0"
              :title="`Download ${ep.name} Master MP4`"
            >
              <Download class="w-3.5 h-3.5" />
              <span>Download Video</span>
            </a>
          </div>
          <div v-else-if="ep.isPrunedVideo" class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70 flex items-center justify-between gap-3">
            <div class="flex items-center space-x-2 text-xs font-mono text-slate-700 dark:text-slate-300 font-bold min-w-0 truncate">
              <Check class="w-4 h-4 text-emerald-500 shrink-0" />
              <span class="truncate">Compiled &amp; Logged ({{ ep.loggedCompiledAt || 'RELEASE_LOG' }}{{ ep.loggedRuntime ? ` • ${ep.loggedRuntime}` : '' }})</span>
            </div>
            <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-700/70 text-slate-600 dark:text-slate-300 shrink-0">
              Local MP4 Pruned
            </span>
          </div>

          <!-- Pipeline Step Cards (4 Focused Tools) -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <router-link 
              :to="`/editor/${franchise.folder}/${ep.id}`"
              class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 hover:border-purple-500/50 text-center space-y-1.5 transition-all group hover:scale-[1.02]"
            >
              <FileText class="w-4 h-4 mx-auto text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform" />
              <div class="text-[11px] font-bold text-slate-900 dark:text-slate-100">1. Script Editor</div>
              <div class="text-[9px] font-mono text-emerald-600 dark:text-emerald-400">4-Act Verified</div>
            </router-link>

            <router-link 
              :to="`/prompts/${franchise.folder}/${ep.id}`"
              class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 hover:border-amber-500/50 text-center space-y-1.5 transition-all group hover:scale-[1.02]"
            >
              <Sparkles class="w-4 h-4 mx-auto text-amber-500 dark:text-amber-400 group-hover:scale-110 transition-transform" />
              <div class="text-[11px] font-bold text-slate-900 dark:text-slate-100">2. Prompt Matrix</div>
              <div class="text-[9px] font-mono text-amber-600 dark:text-amber-400">{{ ep.scenesCount || 0 }} Scenes</div>
            </router-link>

            <router-link 
              :to="`/tts/${franchise.folder}/${ep.id}`"
              class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 hover:border-purple-500/50 text-center space-y-1.5 transition-all group hover:scale-[1.02]"
            >
              <Mic class="w-4 h-4 mx-auto text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform" />
              <div class="text-[11px] font-bold text-slate-900 dark:text-slate-100">3. Audio Studio</div>
              <div class="text-[9px] font-mono text-purple-600 dark:text-purple-400">Edge-TTS Sync</div>
            </router-link>

            <router-link 
              :to="`/video/${franchise.folder}/${ep.id}`"
              class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 hover:border-purple-500/50 text-center space-y-1.5 transition-all group hover:scale-[1.02]"
            >
              <Film class="w-4 h-4 mx-auto text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform" />
              <div class="text-[11px] font-bold text-slate-900 dark:text-slate-100">4. Video Studio</div>
              <div class="text-[9px] font-mono text-purple-600 dark:text-purple-400">3-Stage Stitcher</div>
            </router-link>
          </div>

              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- TAB 2: CHARACTER & ITEM VAULT -->
    <div v-if="activeTab === 'vault'" class="space-y-6">
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 class="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
              <Crown class="w-5 h-5 text-amber-500" />
              <span>Franchise Character, Weapon & Item Vault</span>
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Locked Character DNA tokens, visual prompt anchors, and master reference plates matching Midjourney <code class="text-amber-500">--cref</code> & Google Flow standards.
            </p>
          </div>

          <!-- Filter Bar: Episode Filter & Category Filter Chips -->
          <div class="flex flex-wrap items-center justify-between gap-3 w-full pt-1">
            <!-- Episode Scope Filter -->
            <div class="flex items-center space-x-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl text-xs font-mono">
              <button 
                @click="selectedEpisodeFilter = 'all'"
                class="px-2.5 py-1 rounded-lg transition font-medium cursor-pointer"
                :class="selectedEpisodeFilter === 'all' ? 'bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 font-bold shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'"
              >
                All Episodes ({{ models.length }})
              </button>
              <button 
                v-for="ep in availableEpisodes"
                :key="ep.id"
                @click="selectedEpisodeFilter = ep.id"
                class="px-2.5 py-1 rounded-lg transition font-medium cursor-pointer"
                :class="selectedEpisodeFilter === ep.id ? 'bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 font-bold shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'"
              >
                {{ ep.id.slice(0, 4) }} ({{ getEpisodeModelCount(ep.id) }})
              </button>
            </div>

            <!-- Category Filter Chips -->
            <div class="flex items-center space-x-2 overflow-x-auto">
              <button 
                @click="vaultFilter = 'all'"
                class="px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition cursor-pointer"
                :class="vaultFilter === 'all' ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'"
              >
                All Assets ({{ episodeScopedModels.length }})
              </button>
              <button 
                @click="vaultFilter = 'protagonist'"
                class="px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition cursor-pointer"
                :class="vaultFilter === 'protagonist' ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'"
              >
                Protagonists
              </button>
              <button 
                @click="vaultFilter = 'antagonist'"
                class="px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition cursor-pointer"
                :class="vaultFilter === 'antagonist' ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'"
              >
                Antagonists
              </button>
              <button 
                @click="vaultFilter = 'item'"
                class="px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition cursor-pointer"
                :class="vaultFilter === 'item' ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'"
              >
                Weapons & Items
              </button>
              <button 
                @click="vaultFilter = 'locations'"
                class="px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition cursor-pointer"
                :class="vaultFilter === 'locations' ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'"
              >
                World & Locations
              </button>
            </div>
          </div>
        </div>
        <!-- Character & Item Cards Grid (Matches Uploaded Screenshot Design) -->
        <div class="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-4 pt-2">
          <div 
            v-for="model in filteredModels" 
            :key="model.id"
            class="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/60 shadow-sm space-y-3 flex flex-col justify-between hover:border-purple-500/40 transition"
          >
            <div class="space-y-2.5">
              <!-- Header: Name & Role Badge with UUID Status -->
              <div class="flex items-start justify-between gap-1">
                <div class="min-w-0 flex-1">
                  <h4 class="text-xs font-bold text-slate-900 dark:text-white truncate" :title="model.name">{{ model.name }}</h4>
                  <div class="flex items-center gap-1.5 mt-0.5 flex-wrap">
                    <span 
                      class="text-[10px] font-mono px-1.5 py-0.5 rounded font-semibold inline-block border"
                      :class="getCategoryBadgeClass(model.category)"
                    >
                      {{ model.category }} • {{ model.tier }}
                    </span>
                    <span 
                      class="text-[9px] font-mono px-1.5 py-0.5 rounded-full font-bold border"
                      :class="model.hasPlate 
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' 
                        : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'"
                      :title="model.hasPlate ? 'Master Reference Plate Active' : 'Plate Pending'"
                    >
                      {{ model.hasPlate ? 'Ready' : 'Pending' }}
                    </span>
                  </div>
                </div>
              </div>

              <!-- Model Thumbnail Preview (Dynamic Format: 16:9 vs 9:16) with Drag-and-Drop Image Updating -->
              <div 
                :class="[
                  isVerticalFormat ? 'aspect-[9/16] max-h-64' : 'aspect-video',
                  dragOverModelId === model.id 
                    ? 'ring-2 ring-purple-500 border-purple-500 scale-[1.02] shadow-lg shadow-purple-500/20' 
                    : 'border-slate-200 dark:border-slate-800'
                ]"
                class="w-full rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-950 border relative group transition-all duration-200"
                @dragover.prevent="dragOverModelId = model.id"
                @dragleave.prevent="dragOverModelId === model.id ? dragOverModelId = null : null"
                @drop.prevent="handleDropPlate($event, model)"
              >
                <!-- Hidden file input for manual browse -->
                <input 
                  type="file" 
                  :id="`plate-file-input-${model.id}`" 
                  accept="image/png,image/jpeg,image/webp" 
                  class="hidden" 
                  @change="handleFileChange($event, model)"
                />

                <img 
                  v-if="model.hasPlate"
                  :src="model.url" 
                  :alt="model.name" 
                  class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" 
                />
                <div v-else class="w-full h-full flex flex-col items-center justify-center text-slate-500 space-y-1">
                  <Crown class="w-6 h-6 opacity-40" />
                  <span class="text-[9px] font-mono">Plate Pending</span>
                  <span class="text-[8px] font-mono text-purple-600 dark:text-purple-400">Drop Image Here</span>
                </div>

                <!-- Active Uploading Spinner Overlay -->
                <div 
                  v-if="uploadingModelId === model.id" 
                  class="absolute inset-0 bg-black/80 backdrop-blur-xs flex flex-col items-center justify-center space-y-1.5 z-20"
                >
                  <Loader2 class="w-6 h-6 text-purple-400 animate-spin" />
                  <span class="text-[10px] font-mono text-white font-bold">Updating Plate...</span>
                </div>

                <!-- Drag-Over Visual Overlay -->
                <div 
                  v-if="dragOverModelId === model.id" 
                  class="absolute inset-0 bg-purple-600/80 backdrop-blur-xs flex flex-col items-center justify-center space-y-1 z-20 text-white pointer-events-none"
                >
                  <Upload class="w-7 h-7 animate-bounce" />
                  <span class="text-[11px] font-mono font-bold">Drop Image to Update Plate</span>
                </div>

                <!-- Hover Actions Overlay -->
                <div 
                  v-if="uploadingModelId !== model.id && dragOverModelId !== model.id" 
                  class="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center space-x-2 z-10"
                >
                  <a 
                    v-if="model.hasPlate"
                    :href="model.url" 
                    target="_blank" 
                    class="p-1.5 rounded-lg bg-black/70 hover:bg-black text-white backdrop-blur-xs transition"
                    title="View Full Resolution"
                  >
                    <ExternalLink class="w-3.5 h-3.5" />
                  </a>
                  <button 
                    v-if="model.hasPlate"
                    @click="downloadVaultPlate(model)"
                    class="p-1.5 rounded-lg bg-black/70 hover:bg-black text-white backdrop-blur-xs transition cursor-pointer"
                    title="Download Image"
                  >
                    <Download class="w-3.5 h-3.5" />
                  </button>
                  <button 
                    @click="triggerBrowseFileInput(model.id)"
                    class="p-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white backdrop-blur-xs transition cursor-pointer flex items-center space-x-1"
                    title="Upload / Replace Reference Plate"
                  >
                    <Upload class="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <!-- Google Flow Setup Name Bar (1-Click Paste for Google Flow Reference Setup) -->
              <div 
                @click="copyVaultName(model)"
                class="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between cursor-pointer hover:border-purple-500/50 hover:bg-purple-50/20 dark:hover:bg-purple-950/20 transition group"
                title="Click to copy clean Reference Name (WITHOUT @{}) to paste directly into Google Flow character/object setup"
              >
                <div class="flex items-center space-x-1.5 min-w-0 flex-1">
                  <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 font-bold shrink-0">
                    Flow Name
                  </span>
                  <span class="text-[10px] font-mono text-slate-700 dark:text-slate-300 truncate font-semibold">
                    {{ model.flowName || model.name }}
                  </span>
                </div>
                <span 
                  class="text-[9px] font-mono shrink-0 ml-1 font-bold"
                  :class="copiedVaultId === model.id && copiedVaultType === 'name' ? 'text-emerald-500' : 'text-purple-600 dark:text-purple-400 group-hover:underline'"
                >
                  {{ copiedVaultId === model.id && copiedVaultType === 'name' ? 'Copied' : 'Copy Name' }}
                </span>
              </div>

              <!-- Description -->
              <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2" :title="model.description">
                {{ model.description }}
              </p>
            </div>

            <!-- 4-Button Toolbar (Plate, Name, Prompt, DNA) -->
            <div class="grid grid-cols-4 gap-1.5 pt-2.5 border-t border-slate-200/80 dark:border-slate-800/80">
              <button 
                @click="downloadVaultPlate(model)"
                class="py-1.5 px-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-mono font-semibold flex items-center justify-center space-x-1 transition cursor-pointer border border-slate-200 dark:border-slate-700"
                title="Download Master Reference Plate"
              >
                <Download class="w-3 h-3 shrink-0 text-slate-500 dark:text-slate-400" />
                <span class="truncate">Plate</span>
              </button>

              <button 
                @click="copyVaultName(model)"
                class="py-1.5 px-1 rounded-lg transition cursor-pointer text-[10px] font-mono font-semibold flex items-center justify-center space-x-1"
                :class="copiedVaultId === model.id && copiedVaultType === 'name' 
                  ? 'bg-emerald-600 text-white' 
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'"
                title="Copy Clean Reference Name WITHOUT @{} (for Google Flow Setup)"
              >
                <Check v-if="copiedVaultId === model.id && copiedVaultType === 'name'" class="w-3 h-3 shrink-0" />
                <Tag v-else class="w-3 h-3 shrink-0 text-slate-500" />
                <span class="truncate">{{ copiedVaultId === model.id && copiedVaultType === 'name' ? 'Copied' : 'Name' }}</span>
              </button>

              <button 
                @click="copyVaultPrompt(model)"
                class="py-1.5 px-1 rounded-lg transition cursor-pointer text-[10px] font-mono font-semibold flex items-center justify-center space-x-1"
                :class="copiedVaultId === model.id && copiedVaultType === 'prompt' 
                  ? 'bg-emerald-600 text-white' 
                  : 'bg-purple-500/10 hover:bg-purple-500/20 text-purple-600 dark:text-purple-400'"
                title="Copy Full Generation Prompt for Google Flow / Midjourney"
              >
                <Check v-if="copiedVaultId === model.id && copiedVaultType === 'prompt'" class="w-3 h-3 shrink-0" />
                <Sparkles v-else class="w-3 h-3 shrink-0" />
                <span class="truncate">{{ copiedVaultId === model.id && copiedVaultType === 'prompt' ? 'Copied' : 'Prompt' }}</span>
              </button>

              <button 
                @click="copyVaultDna(model)"
                class="py-1.5 px-1 rounded-lg transition cursor-pointer text-[10px] font-mono font-semibold flex items-center justify-center space-x-1"
                :class="copiedVaultId === model.id && copiedVaultType === 'dna' 
                  ? 'bg-emerald-600 text-white' 
                  : 'bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400'"
                title="Copy Visual DNA Prompt Anchor"
              >
                <Check v-if="copiedVaultId === model.id && copiedVaultType === 'dna'" class="w-3 h-3 shrink-0" />
                <Copy v-else class="w-3 h-3 shrink-0" />
                <span class="truncate">{{ copiedVaultId === model.id && copiedVaultType === 'dna' ? 'Copied' : 'DNA' }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- TAB 3: MULTI-EPISODE MASTER COMPILER -->
    <div v-if="activeTab === 'compiler'" class="space-y-6">
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div class="space-y-1">
          <h2 class="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <Film class="w-5 h-5 text-purple-600 dark:text-purple-400" />
            <span>Multi-Episode Master Compiler (Arc Features & Season Movies)</span>
          </h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Concatenate multiple completed episode master MP4s into standalone 2-hour+ (≥ 120m) Act Features or Season Movies with automatic chapter markers.
          </p>
        </div>

        <!-- Act-Grouped Episode Selection Ledger (Prevents Cross-Act Contamination) -->
        <div class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <label class="text-xs font-mono uppercase text-slate-400 font-bold">Select Act / Episodes to Concatenate</label>
            <div class="flex flex-wrap items-center gap-2">
              <button
                v-if="hiddenCompilerCount > 0 || showIncompleteCompiler"
                type="button"
                @click="showIncompleteCompiler = !showIncompleteCompiler"
                class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-500/50 text-[11px] font-mono text-slate-600 dark:text-slate-300 transition cursor-pointer"
              >
                {{ showIncompleteCompiler ? 'Hide Missing & Pruned' : `Show Missing & Pruned (${hiddenCompilerCount})` }}
              </button>
              <label class="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-600 dark:text-slate-300 cursor-pointer select-none px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <input type="checkbox" v-model="omnibusEnableSfx" class="rounded border-slate-300 text-purple-600 focus:ring-purple-500" />
                <span>--sfx</span>
              </label>
              <label class="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-600 dark:text-slate-300 cursor-pointer select-none px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <input type="checkbox" v-model="omnibusEnableImpactMotion" class="rounded border-slate-300 text-purple-600 focus:ring-purple-500" />
                <span>--impact-motion</span>
              </label>
              <code v-if="detectedSelectedAct" class="text-[11px] font-mono bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 rounded-lg select-all">
                CLI: node studio/scripts/fast-compile.mjs {{ route.params.id }} --act {{ detectedSelectedAct.actNumber }}{{ omnibusEnableSfx ? ' --sfx' : '' }}{{ omnibusEnableImpactMotion ? ' --impact-motion' : '' }}
              </code>
            </div>
          </div>

          <div
            v-if="compilerActs.length === 0"
            class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400"
          >
            <span>No local episode MP4s currently on disk ({{ loggedPrunedEpisodesCount }} logged as compiled/pruned in RELEASE_LOG.md).</span>
            <button
              v-if="hiddenCompilerCount > 0"
              type="button"
              @click="showIncompleteCompiler = true"
              class="px-3 py-1 rounded-lg bg-purple-600/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 font-mono font-bold cursor-pointer"
            >
              Show All ({{ availableEpisodes.length }})
            </button>
          </div>

          <div
            v-for="act in compilerActs"
            :key="act.actNumber"
            class="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 space-y-3"
          >
            <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80 dark:border-slate-800/80">
              <div class="flex items-center space-x-2">
                <span class="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                  Act {{ act.actNumber }} ({{ act.rangeLabel }})
                </span>
                <span class="text-xs font-bold text-slate-900 dark:text-white">{{ act.title }}</span>
                <span
                  v-if="act.hasCompiledAct"
                  class="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                >
                  ✓ Compiled ({{ act.totalDurationFormatted || 'Ready' }})
                </span>
              </div>
              <button
                type="button"
                @click="selectActEpisodes(act)"
                class="px-3 py-1 rounded-lg bg-purple-600/10 hover:bg-purple-600 hover:text-white text-purple-600 dark:text-purple-400 border border-purple-500/20 text-[11px] font-mono font-bold transition cursor-pointer"
              >
                Select Act {{ act.actNumber }} Only
              </button>
            </div>

            <div class="space-y-2">
              <div 
                v-for="ep in act.episodes" 
                :key="ep.id"
                class="p-3.5 rounded-xl border flex items-center justify-between transition-all"
                :class="ep.hasCompiledVideo 
                  ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800' 
                  : 'bg-slate-50/50 dark:bg-slate-950/30 border-dashed border-slate-200 dark:border-slate-800 opacity-60'"
              >
                <div class="flex items-center space-x-3">
                  <input 
                    type="checkbox" 
                    :id="ep.id" 
                    v-model="selectedEpisodes" 
                    :value="ep.id"
                    :disabled="!ep.hasCompiledVideo"
                    class="w-4 h-4 rounded text-purple-600 focus:ring-purple-500 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                  />
                  <label :for="ep.id" :class="ep.hasCompiledVideo ? 'cursor-pointer' : 'cursor-not-allowed'">
                    <div class="text-xs font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                      <span>{{ ep.name }}</span>
                      <span v-if="!ep.hasCompiledVideo && ep.isPrunedVideo" class="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700 font-bold">
                        Compiled &amp; Pruned
                      </span>
                      <span v-else-if="!ep.hasCompiledVideo" class="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold">
                        No Master Video
                      </span>
                    </div>
                    <div class="text-[10px] font-mono text-slate-500 dark:text-slate-400">{{ ep.id }}</div>
                  </label>
                </div>

                <div class="flex items-center space-x-2">
                  <span v-if="ep.hasCompiledVideo" class="text-xs font-mono px-2.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 font-bold flex items-center space-x-1">
                    <Check class="w-3.5 h-3.5" />
                    <span>Master Video Ready ({{ ep.videoSizeFormatted || '1080p' }})</span>
                  </span>
                  <a 
                    v-if="ep.hasCompiledVideo"
                    :href="`/api/episodes/${franchise.folder || $route.params.id}/${ep.id}/video-stream?file=01_Episode_Master_1080p.mp4&download=1`"
                    :download="`${franchise.folder}_${ep.id}_Master_1080p.mp4`"
                    class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-500 text-xs font-mono text-purple-600 dark:text-purple-400 flex items-center space-x-1 transition shadow-xs cursor-pointer hover:scale-[1.02]"
                    :title="`Download ${ep.name} Master MP4`"
                  >
                    <Download class="w-3 h-3" />
                    <span>Download</span>
                  </a>
                  <span v-else-if="ep.isPrunedVideo" class="text-xs font-mono px-2.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-bold flex items-center space-x-1">
                    <Check class="w-3.5 h-3.5 text-emerald-500" />
                    <span>Logged ({{ ep.loggedCompiledAt || 'Done' }})</span>
                  </span>
                  <span v-else class="text-xs font-mono px-2.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 font-bold flex items-center space-x-1">
                    <span>⏳ Compilation Pending</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Render Controls with 3-Mode Split Pipeline Dropdown -->
        <div class="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="text-xs font-mono text-slate-500">
            Selected: <span class="text-purple-600 dark:text-purple-400 font-bold">{{ selectedEpisodes.length }}</span> episode(s)
          </div>

          <div class="relative inline-flex items-center rounded-xl shadow-lg shadow-purple-900/20">
            <!-- Click-away backdrop -->
            <div 
              v-if="isCompileDropdownOpen" 
              @click="isCompileDropdownOpen = false" 
              class="fixed inset-0 z-40"
            ></div>

            <!-- Primary Action Button -->
            <button 
              @click="triggerOmnibusCompile" 
              :disabled="selectedEpisodes.length === 0 || isCompilingOmnibus"
              class="px-5 py-2.5 rounded-l-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-bold font-mono flex items-center space-x-2 transition cursor-pointer"
            >
              <Loader2 v-if="isCompilingOmnibus" class="w-4 h-4 animate-spin" />
              <Zap v-else-if="activeCompileMode === 'fresh_compile'" class="w-4 h-4 text-amber-300" />
              <Sparkles v-else-if="activeCompileMode === 'smart_compile'" class="w-4 h-4 text-purple-300" />
              <Film v-else class="w-4 h-4" />
              <span>
                {{ isCompilingOmnibus 
                    ? (activeCompileMode === 'fresh_compile' 
                        ? 'Fresh GPU Rendering & Stitching...' 
                        : (activeCompileMode === 'smart_compile' ? 'Verifying & Stitching...' : 'Stitching Master Movie...')) 
                    : (activeCompileMode === 'fresh_compile' 
                        ? 'Force Fresh Re-render & Master Stitch' 
                        : (activeCompileMode === 'smart_compile' ? 'Verify Batches & Stitch Master' : 'Stitch Master Multi-Episode Movie')) 
                }}
              </span>
            </button>

            <!-- Dropdown Toggle Chevron Button -->
            <button
              @click="isCompileDropdownOpen = !isCompileDropdownOpen"
              :disabled="selectedEpisodes.length === 0 || isCompilingOmnibus"
              class="px-3 py-2.5 rounded-r-xl bg-purple-700 hover:bg-purple-800 border-l border-purple-500/40 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center transition cursor-pointer"
              title="Select compilation pipeline mode"
            >
              <ChevronDown class="w-4 h-4 transition-transform duration-200" :class="{ 'rotate-180': isCompileDropdownOpen }" />
            </button>

            <!-- Dropdown Popover Menu (Upward) -->
            <transition name="fade">
              <div
                v-if="isCompileDropdownOpen"
                class="absolute right-0 bottom-full mb-2 w-84 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-2 z-50 space-y-1 backdrop-blur-md"
              >
                <div class="px-3 py-2 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <span class="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">Omnibus Pipeline Mode</span>
                  <span class="text-[10px] font-mono text-purple-600 dark:text-purple-400 font-semibold">{{ selectedEpisodes.length }} ep</span>
                </div>

                <!-- Option 1: Fast Stitch -->
                <button
                  type="button"
                  @click="selectCompileMode('fast_stitch')"
                  class="w-full text-left p-2.5 rounded-xl transition flex items-start space-x-3 cursor-pointer"
                  :class="activeCompileMode === 'fast_stitch' ? 'bg-purple-50 dark:bg-purple-950/50 border border-purple-500/30' : 'hover:bg-slate-100 dark:hover:bg-slate-800/70 border border-transparent'"
                >
                  <div class="p-2 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 mt-0.5 shrink-0">
                    <Film class="w-4 h-4" />
                  </div>
                  <div class="space-y-0.5 flex-1 min-w-0">
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-bold text-slate-900 dark:text-white">Fast Stream Stitch</span>
                      <span class="text-[9px] font-mono px-1.5 py-0.2 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 font-bold border border-emerald-500/20">&lt; 5s Instant</span>
                    </div>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      Stitch existing compiled master videos losslessly without re-encoding.
                    </p>
                  </div>
                  <Check v-if="activeCompileMode === 'fast_stitch'" class="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0 mt-1" />
                </button>

                <!-- Option 2: Smart Compile & Stitch -->
                <button
                  type="button"
                  @click="selectCompileMode('smart_compile')"
                  class="w-full text-left p-2.5 rounded-xl transition flex items-start space-x-3 cursor-pointer"
                  :class="activeCompileMode === 'smart_compile' ? 'bg-purple-50 dark:bg-purple-950/50 border border-purple-500/30' : 'hover:bg-slate-100 dark:hover:bg-slate-800/70 border border-transparent'"
                >
                  <div class="p-2 rounded-lg bg-purple-500/10 text-purple-400 mt-0.5 shrink-0">
                    <Sparkles class="w-4 h-4" />
                  </div>
                  <div class="space-y-0.5 flex-1 min-w-0">
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-bold text-slate-900 dark:text-white">Verify Batches &amp; Stitch</span>
                      <span class="text-[9px] font-mono px-1.5 py-0.2 rounded bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 font-bold border border-purple-500/20">Smart-Skip</span>
                    </div>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      Check batches, render any missing scenes, re-stitch masters, then concat.
                    </p>
                  </div>
                  <Check v-if="activeCompileMode === 'smart_compile'" class="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0 mt-1" />
                </button>

                <!-- Option 3: Force Fresh Re-render All Batches -->
                <button
                  type="button"
                  @click="selectCompileMode('fresh_compile')"
                  class="w-full text-left p-2.5 rounded-xl transition flex items-start space-x-3 cursor-pointer"
                  :class="activeCompileMode === 'fresh_compile' ? 'bg-purple-50 dark:bg-purple-950/50 border border-purple-500/30' : 'hover:bg-slate-100 dark:hover:bg-slate-800/70 border border-transparent'"
                >
                  <div class="p-2 rounded-lg bg-amber-500/10 text-amber-500 mt-0.5 shrink-0">
                    <Zap class="w-4 h-4" />
                  </div>
                  <div class="space-y-0.5 flex-1 min-w-0">
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-bold text-slate-900 dark:text-white">Force Fresh Re-render</span>
                      <span class="text-[9px] font-mono px-1.5 py-0.2 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 font-bold border border-amber-500/20">Zero Cache</span>
                    </div>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      Purge clip cache, ignore existing batches, re-render every cut with GPU from scratch.
                    </p>
                  </div>
                  <Check v-if="activeCompileMode === 'fresh_compile'" class="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0 mt-1" />
                </button>
              </div>
            </transition>
          </div>
        </div>

        <!-- Compiled Master Omnibus Movies List -->
        <div v-if="omnibusFiles.length > 0" class="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-xs font-mono uppercase text-slate-400 font-bold flex items-center space-x-2">
              <Film class="w-3.5 h-3.5 text-purple-600" />
              <span>Compiled Master Movie &amp; Omnibus Files</span>
            </h3>
            <span class="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-bold">
              {{ omnibusFiles.length }} Video(s) Ready
            </span>
          </div>

          <div class="space-y-2">
            <div 
              v-for="file in omnibusFiles" 
              :key="file.filename"
              class="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-purple-500/40 transition"
            >
              <div class="space-y-1 min-w-0">
                <div class="text-xs font-bold font-mono text-slate-900 dark:text-white truncate">
                  🎬 {{ file.filename }}
                </div>
                <div class="text-[11px] font-mono text-slate-500 flex items-center space-x-3">
                  <span>Size: {{ file.sizeFormatted }}</span>
                  <span>•</span>
                  <span>Lossless 1080p Concat</span>
                </div>
              </div>

              <div class="flex items-center space-x-2 shrink-0">
                <a 
                  :href="file.url + '&download=1'"
                  :download="file.filename"
                  class="px-3.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-500 text-xs font-mono text-purple-600 dark:text-purple-400 flex items-center space-x-1.5 transition"
                >
                  <Download class="w-3.5 h-3.5" />
                  <span>Download MP4</span>
                </a>
                <button 
                  @click="deleteOmnibusFile(file.filename)"
                  class="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-mono text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 flex items-center space-x-1.5 transition cursor-pointer"
                  title="Delete compiled master video"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- TAB 4: YOUTUBE LAUNCHPAD & PACKAGING HUB -->
    <div v-if="activeTab === 'youtube'" class="space-y-6">
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 class="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
              <Youtube class="w-5 h-5 text-rose-500" />
              <span>YouTube Launchpad & Packaging Hub</span>
            </h2>
            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              5 High-CTR Title Archetypes (&le;100 chars), Pure-Image 3-Variant Thumbnails (<2MB MozJPEG compliant), SEO descriptions, and pinned comments.
            </p>
          </div>

          <!-- Compiled Master Release Selector Dropdown & Quick Download -->
          <div class="flex items-center space-x-3 flex-wrap gap-y-2">
            <div class="flex items-center space-x-2">
              <label class="text-xs font-mono text-slate-400 font-semibold">Select Release Target:</label>
              <select 
                v-model="selectedPackageEpisode" 
                @change="loadPackagingData"
                :disabled="compiledReleases.length === 0"
                class="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-white cursor-pointer disabled:opacity-50"
              >
                <option v-if="compiledReleases.length === 0" value="" disabled>
                  No compiled Master Compiler releases yet
                </option>
                <optgroup v-else label="Compiled Master Compiler Releases">
                  <option
                    v-for="rel in compiledReleases"
                    :key="rel.id"
                    :value="rel.id"
                  >
                    {{ rel.isDiscreteAct ? `⚡ Part ${rel.partNumber}` : `🎬 Act ${rel.actNumber}` }} ({{ rel.rangeLabel }}) — {{ rel.totalDurationFormatted }} [{{ rel.fileSizeFormatted }}]
                  </option>
                </optgroup>
              </select>
            </div>

            <a 
              v-if="currentSelectedEpisodeVideoDownloadUrl"
              :href="currentSelectedEpisodeVideoDownloadUrl"
              :download="currentSelectedEpisodeVideoFilename"
              class="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold font-mono flex items-center space-x-1.5 shadow-sm shadow-purple-900/20 transition cursor-pointer hover:scale-[1.02]"
              :title="`Download ${currentSelectedEpisodeVideoFilename}`"
            >
              <Download class="w-3.5 h-3.5" />
              <span>Download Video ({{ currentSelectedEpisodeVideoSize }})</span>
            </a>
          </div>
        </div>

        <!-- Sub-Tab Pill Switcher (YouTube vs TikTok & Shorts) -->
        <div class="flex items-center space-x-2 bg-slate-100 dark:bg-slate-950 p-1 rounded-xl border border-slate-200 dark:border-slate-800 w-fit">
          <button 
            @click="launchpadSubTab = 'youtube'"
            :class="launchpadSubTab === 'youtube' 
              ? 'bg-rose-600 text-white font-bold shadow-md shadow-rose-900/20' 
              : 'text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400'"
            class="px-4 py-2 rounded-lg text-xs font-mono flex items-center space-x-2 transition cursor-pointer"
          >
            <Youtube class="w-4 h-4" />
            <span>YouTube Launchpad</span>
          </button>
          <button 
            @click="selectTikTokSubTab"
            :class="launchpadSubTab === 'tiktok' 
              ? 'bg-gradient-to-r from-amber-500 to-rose-500 text-white font-bold shadow-md shadow-rose-900/20' 
              : 'text-slate-600 dark:text-slate-400 hover:text-amber-500 dark:hover:text-amber-400'"
            class="px-4 py-2 rounded-lg text-xs font-mono flex items-center space-x-2 transition cursor-pointer"
          >
            <Zap class="w-4 h-4" />
            <span>TikTok &amp; Shorts Kit</span>
          </button>
        </div>

        <!-- EMPTY STATE WHEN NO COMPILED MASTER RELEASES EXIST -->
        <div v-if="compiledReleases.length === 0" class="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 p-8 text-center space-y-2">
          <p class="text-sm font-bold text-slate-900 dark:text-white">No Compiled Master Releases Found</p>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Compile an Act or Multi-Episode Omnibus in the Master Compiler above to unlock YouTube titles, chapter timestamps, and climax thumbnail concepts.
          </p>
        </div>

        <!-- SUB-TAB 1: YOUTUBE LAUNCHPAD -->
        <div v-else-if="launchpadSubTab === 'youtube'" class="space-y-6">
        <!-- 1. The 3 High-CTR Master Thumbnails Showcase -->
        <div class="space-y-4 pt-2">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
              <Sparkles class="w-4 h-4 text-amber-500" />
              <span>{{ (pkgData?.thumbnailVariants || []).length === 1 ? "Locked Master YouTube Thumbnail (Zero-Tag Pure Storytelling)" : "The 3 High-CTR Visual Thumbnail Showcase (Zero-Tag Pure Storytelling)" }}</span>
            </h3>
            <span class="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-bold">100% YouTube Compliant (<2MB MozJPEG)</span>
          </div>

          <div :class="(pkgData?.thumbnailVariants || []).length === 1 ? 'max-w-md' : 'grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-6'">
            <div 
              v-for="(variant, idx) in (pkgData?.thumbnailVariants || [])" 
              :key="variant.id || idx"
              class="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 transition-all relative"
              :class="variant.id === 'concept_a' ? 'hover:border-purple-500/40' : variant.id === 'concept_b' ? 'hover:border-amber-500/40' : 'hover:border-rose-500/40'"
            >
              <div class="aspect-video w-full rounded-xl bg-slate-900 overflow-hidden relative border border-slate-200 dark:border-slate-800">
                <img 
                  :src="variant.url || `/api/episodes/${franchise.folder}/${selectedPackageEpisode}/thumbnails/${variant.filename}`" 
                  :alt="variant.name"
                  class="w-full h-full object-cover"
                  @error="onThumbError"
                />

                <!-- Dynamic High-CTR Yellow Badge Live Preview Overlay (Top-Left) -->
                <div 
                  v-if="activeThumbnailBadge && !variant.hasBakedBadge" 
                  class="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-yellow-400 text-slate-950 font-black text-xs font-mono tracking-wider shadow-xl border border-yellow-200 shadow-yellow-500/40 flex items-center space-x-1 z-10 select-none pointer-events-none"
                >
                  <span>⚡ {{ activeThumbnailBadge }}</span>
                </div>

                <!-- Concept Category Badge (Top-Right) -->
                <span 
                  class="absolute top-2.5 right-2.5 text-[9px] font-mono px-2 py-0.5 rounded text-white font-bold uppercase shadow-sm z-10"
                  :class="variant.id === 'concept_a' ? 'bg-purple-600/90' : variant.id === 'concept_b' ? 'bg-amber-600/90' : 'bg-rose-600/90'"
                >
                  {{ variant.id === 'concept_a' ? 'Concept A' : variant.id === 'concept_b' ? 'Concept B' : 'Concept C' }}
                </span>

                <span v-if="variant.hasImage" class="absolute bottom-2 right-2 text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/75 backdrop-blur-sm text-emerald-400 font-bold border border-emerald-500/30 z-10">
                  {{ variant.fileSizeFormatted }} MozJPEG
                </span>
              </div>

              <div class="space-y-1">
                <h4 class="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">{{ variant.name }}</h4>
                <p class="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{{ variant.composition || variant.subtitle }}</p>
              </div>

              <!-- Action Controls: Split Download Dropdown & Prompt Button -->
              <div class="pt-1 flex items-center space-x-2 relative">
                <!-- Split Download Dropdown -->
                <div class="flex-1 flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm relative">
                  <button 
                    @click="downloadDynamicThumbnail(variant, activeThumbnailBadge)"
                    :disabled="isDownloadingThumb"
                    class="flex-1 py-1.5 px-2 text-[11px] font-mono text-slate-700 dark:text-slate-300 hover:text-purple-600 dark:hover:text-purple-400 flex items-center justify-center space-x-1.5 transition cursor-pointer truncate"
                    :title="`Download thumbnail with ${activeThumbnailBadge ? activeThumbnailBadge + ' badge' : 'clean artwork'}`"
                  >
                    <Loader2 v-if="isDownloadingThumb" class="w-3 h-3 animate-spin text-purple-600 shrink-0" />
                    <Download v-else class="w-3 h-3 shrink-0" />
                    <span class="truncate font-semibold">
                      {{ activeThumbnailBadge ? `Download (${activeThumbnailBadge})` : 'Download Clean' }}
                    </span>
                  </button>
                  <button 
                    @click.stop="toggleDownloadMenu(variant.id)"
                    class="px-2 py-1.5 border-l border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 hover:text-purple-600 flex items-center justify-center cursor-pointer transition shrink-0"
                    title="Choose badge version"
                  >
                    <ChevronDown class="w-3 h-3 transition-transform" :class="activeDropdownCard === variant.id ? 'rotate-180' : ''" />
                  </button>

                  <!-- Badge Selection Dropdown Menu -->
                  <div 
                    v-if="activeDropdownCard === variant.id" 
                    class="absolute bottom-full left-0 mb-1.5 w-60 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl z-30 space-y-0.5"
                  >
                    <div class="px-3 py-1.5 text-[10px] font-mono uppercase text-slate-400 font-bold border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <span>Select Badge Version</span>
                      <span class="text-purple-600 font-bold">Dynamic Canvas</span>
                    </div>
                    <button
                      v-for="opt in dynamicBadgeOptions"
                      :key="opt.id"
                      @click.stop="selectBadgeAndDownload(variant, opt.badgeText)"
                      class="w-full text-left px-3 py-2 text-xs font-mono flex items-center justify-between hover:bg-purple-50 dark:hover:bg-purple-950/60 transition cursor-pointer"
                      :class="activeThumbnailBadge === opt.badgeText ? 'text-purple-600 dark:text-purple-400 font-bold bg-purple-50/50 dark:bg-purple-950/30' : 'text-slate-700 dark:text-slate-300'"
                    >
                      <span>{{ opt.label }}</span>
                      <Check v-if="activeThumbnailBadge === opt.badgeText" class="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    </button>
                  </div>
                </div>

                <!-- Upload Custom 16:9 Plate Button -->
                <label
                  class="py-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-purple-500 text-slate-700 dark:text-slate-300 text-[11px] font-mono flex items-center justify-center cursor-pointer transition shrink-0"
                  title="Upload custom 16:9 thumbnail plate"
                >
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    class="hidden"
                    @change="(e) => onCompiledThumbFileSelected(e, variant.id)"
                  />
                </label>

                <!-- Prompt Copy Button -->
                <button 
                  @click="copyToken(variant.prompt)"
                  class="py-1.5 px-2.5 rounded-lg text-white text-[11px] font-mono flex items-center justify-center space-x-1 cursor-pointer transition shrink-0"
                  :class="variant.id === 'concept_a' ? 'bg-purple-600 hover:bg-purple-700' : variant.id === 'concept_b' ? 'bg-amber-600 hover:bg-amber-700' : 'bg-rose-600 hover:bg-rose-700'"
                  title="Copy illustration prompt"
                >
                  <Copy class="w-3 h-3" />
                  <span>Prompt</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. The 10 High-CTR Title Archetypes -->
        <div class="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div class="flex items-center justify-between">
            <h3 class="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
              <FileText class="w-4 h-4 text-purple-600" />
              <span>Unified Franchise Titles &amp; Format Variants (&le; 100 Characters)</span>
            </h3>
            <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold">
              {{ displayedTitles.length }} Formats Ready
            </span>
          </div>

          <div class="space-y-2.5">
            <div 
              v-for="(item, idx) in displayedTitles" 
              :key="idx"
              class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-purple-500/40 transition-all group"
            >
              <div class="space-y-1 min-w-0 flex-1">
                <div class="flex items-center space-x-2 flex-wrap gap-y-1">
                  <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 font-bold">
                    {{ typeof item === 'object' && item.archetype ? item.archetype : `Archetype ${idx + 1}` }}
                  </span>
                  <span v-if="typeof item === 'object' && item.ctrScore" class="text-[10px] font-mono text-amber-500 font-bold">
                    🔥 {{ item.ctrScore }} CTR
                  </span>
                  <span class="text-[10px] font-mono text-slate-400">
                    • {{ (typeof item === 'string' ? item : item.title).length }} / 100 Chars
                  </span>
                </div>
                <div class="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                  {{ typeof item === 'string' ? item : item.title }}
                </div>
              </div>
              <button 
                @click="copyToken(typeof item === 'string' ? item : item.title)"
                class="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-500/40 text-xs font-mono text-purple-600 dark:text-purple-400 flex items-center justify-center space-x-1 cursor-pointer shrink-0 transition"
              >
                <Copy class="w-3.5 h-3.5" />
                <span>Copy Title</span>
              </button>
            </div>
          </div>
        </div>

        <!-- 3. Description & SEO Timestamps -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <label class="text-xs font-mono uppercase text-slate-400 font-bold">SEO Description & Chapter Timestamps</label>
              <button 
                @click="copyToken(pkgData?.description || '')"
                class="text-xs font-mono text-purple-600 dark:text-purple-400 hover:underline flex items-center space-x-1 cursor-pointer"
              >
                <Copy class="w-3 h-3" />
                <span>Copy Description</span>
              </button>
            </div>
            <textarea 
              readonly 
              :value="pkgData?.description || 'Loading SEO description...'"
              rows="8"
              class="w-full bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs font-mono text-slate-700 dark:text-slate-300 resize-none"
            ></textarea>
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <label class="text-xs font-mono uppercase text-slate-400 font-bold">Pinned High-Retention Comment</label>
              <button 
                @click="copyToken(pkgData?.pinnedComment || '')"
                class="text-xs font-mono text-purple-600 dark:text-purple-400 hover:underline flex items-center space-x-1 cursor-pointer"
              >
                <Copy class="w-3 h-3" />
                <span>Copy Comment</span>
              </button>
            </div>
            <textarea 
              readonly 
              :value="pkgData?.pinnedComment || 'Loading pinned comment...'"
              rows="8"
              class="w-full bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-3 text-xs font-mono text-slate-700 dark:text-slate-300 resize-none"
            ></textarea>
          </div>
        </div>
        </div>
        <!-- END SUB-TAB 1 -->

        <!-- SUB-TAB 2: TIKTOK & YOUTUBE SHORTS KIT -->
        <div v-else-if="launchpadSubTab === 'tiktok'" class="space-y-6">
          <!-- SERIES FUTURE-EVENTS TEASER SHORT (ONE-TIME 9:16 NATIVE WAVE-OF-6) -->
          <div class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5 shadow-sm">
            <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div class="space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <Sparkles class="w-4 h-4 text-amber-500" />
                  <h3 class="text-sm font-bold text-slate-900 dark:text-white">
                    Series Future-Events Teaser Short (9:16 Native Trailer)
                  </h3>
                  <span class="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                    ONE-TIME WAVE OF 6
                  </span>
                </div>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  Dedicated 40s future-arc hype trailer from <span class="font-mono">Series_Teaser_Short.md</span> — funnels Shorts &amp; TikTok viewers into Part 1.
                </p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <span
                  v-if="teaserData?.exists"
                  class="px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border"
                  :class="teaserData.uploadedCount === 6
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'"
                >
                  {{ teaserData.uploadedCount || 0 }} / 6 Plates Uploaded
                </span>
                <button
                  v-if="teaserData?.flowDeck"
                  @click="copyTeaserField('flowDeck', teaserData.flowDeck)"
                  class="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold flex items-center space-x-1.5 hover:opacity-90 transition cursor-pointer"
                >
                  <Check v-if="copiedTeaserField === 'flowDeck'" class="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
                  <Copy v-else class="w-3.5 h-3.5" />
                  <span>{{ copiedTeaserField === 'flowDeck' ? 'Copied Flow Deck!' : 'Copy 9:16 Flow Wave-of-6' }}</span>
                </button>
              </div>
            </div>

            <div v-if="isLoadingTeaser" class="flex items-center justify-center py-8 space-x-2 text-xs font-mono text-slate-400">
              <Loader2 class="w-4 h-4 animate-spin text-amber-500" />
              <span>Loading Series Teaser Short kit...</span>
            </div>

            <div v-else-if="!teaserData?.exists" class="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 p-6 text-center space-y-1.5">
              <p class="text-xs font-bold text-slate-700 dark:text-slate-200">No Series Teaser Short Draft Yet</p>
              <p class="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                Add 00_Series_Bible_and_Character_DNA/Series_Teaser_Short.md to unlock the 9:16 Future-Act Trailer builder for this series.
              </p>
            </div>

            <div v-else class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <!-- Left Col (4 cols): 9:16 Preview & Compile -->
              <div class="lg:col-span-4 space-y-3">
                <div class="bg-slate-950 rounded-2xl p-3 border border-slate-800 flex flex-col items-center justify-center relative overflow-hidden min-h-[380px]">
                  <video
                    v-if="teaserData?.video?.url"
                    controls
                    playsinline
                    class="w-full max-w-[210px] aspect-[9/16] rounded-xl shadow-2xl object-cover bg-black border border-slate-800"
                    :src="teaserData.video.url"
                  ></video>
                  <div v-else class="text-center p-4 space-y-2 max-w-[220px]">
                    <div class="w-12 h-12 mx-auto rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                      <Film class="w-6 h-6" />
                    </div>
                    <p class="text-xs font-bold text-white">9:16 Teaser Not Compiled</p>
                    <p class="text-[11px] text-slate-400 leading-relaxed">
                      Upload all 6 vertical Google Flow plates on the right, then compile with fluid motion, xfade transitions, BGM, and WordBoundary subtitles.
                    </p>
                  </div>

                  <div
                    v-if="isCompilingTeaser"
                    class="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-4 space-y-2 z-10"
                  >
                    <Loader2 class="w-7 h-7 text-amber-400 animate-spin" />
                    <p class="text-xs font-mono text-amber-200 font-bold text-center">Rendering 9:16 Teaser Short...</p>
                    <span class="text-[10px] font-mono text-slate-400">Fluid Motion • xfade • ASS Subtitles • BGM</span>
                  </div>
                </div>

                <button
                  @click="compileTeaserShort"
                  :disabled="isCompilingTeaser || !teaserData.readyToCompile"
                  class="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 via-rose-500 to-purple-600 hover:opacity-95 text-white text-xs font-bold flex items-center justify-center space-x-2 shadow-md transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Loader2 v-if="isCompilingTeaser" class="w-4 h-4 animate-spin" />
                  <Sparkles v-else class="w-4 h-4" />
                  <span>{{ teaserData?.video?.url ? 'Re-Compile 9:16 Teaser MP4' : 'Compile 9:16 Teaser MP4' }}</span>
                </button>

                <a
                  v-if="teaserData?.video?.url"
                  :href="`${teaserData.video.url}&download=1`"
                  class="w-full py-2 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center space-x-2 transition border border-slate-200 dark:border-slate-700"
                >
                  <Download class="w-4 h-4 text-emerald-500" />
                  <span>Download MP4 ({{ teaserData.video.formattedDuration }} • {{ teaserData.video.filesizeFormatted }})</span>
                </a>

                <p v-if="teaserError" class="text-[11px] font-mono text-rose-500 bg-rose-500/10 border border-rose-500/20 rounded-lg p-2.5">
                  {{ teaserError }}
                </p>
              </div>

              <!-- Right Col (8 cols): 6-Plate Drop Grid + Copyable Metadata -->
              <div class="lg:col-span-8 space-y-4">
                <div v-if="teaserData.referencePlate" class="text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2">
                  Google Flow Reference Plate: <span class="text-slate-900 dark:text-slate-200 font-bold">{{ teaserData.referencePlate }}</span>
                </div>

                <!-- Dedicated Batch / .ZIP Dropzone (Matches Prompt Matrix UX) -->
                <label
                  @dragover.prevent="isDraggingTeaserDropzone = true"
                  @dragenter.prevent="isDraggingTeaserDropzone = true"
                  @dragleave.prevent="onTeaserDropzoneDragLeave"
                  @drop.prevent="handleTeaserGridDrop"
                  :class="isDraggingTeaserDropzone
                    ? 'border-amber-500 bg-amber-500/15 ring-2 ring-amber-500/40'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 hover:border-amber-500/60'"
                  class="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border-2 border-dashed cursor-pointer transition select-none"
                >
                  <input
                    type="file"
                    accept=".zip,image/*"
                    multiple
                    class="hidden"
                    @change="handleTeaserDropzoneInput"
                  />
                  <div class="flex items-center space-x-3 pointer-events-none">
                    <div class="w-9 h-9 rounded-lg bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                      <Loader2 v-if="isUploadingTeaserZip" class="w-5 h-5 animate-spin" />
                      <Upload v-else class="w-5 h-5" />
                    </div>
                    <div>
                      <div class="text-xs font-bold text-slate-900 dark:text-white">
                        {{ isUploadingTeaserZip ? 'Extracting .ZIP & Auto-Mapping Plates...' : 'Drop .ZIP Archive or 1–6 Vertical Plates Here' }}
                      </div>
                      <div class="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        Auto-maps Google Flow .ZIP, JPG, PNG, or WEBP into SHORT_01 – SHORT_06
                      </div>
                    </div>
                  </div>
                  <span class="shrink-0 px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-[11px] font-mono font-bold text-slate-700 dark:text-slate-200 pointer-events-none">
                    Browse / Drop
                  </span>
                </label>

                <!-- 6-Slot Vertical Plate Grid (Click or Drag & Drop Single/Batch/ZIP) -->
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <label
                    v-for="plate in teaserData.plates"
                    :key="plate.tag"
                    @dragover.prevent="dragOverTeaserTag = plate.tag"
                    @dragenter.prevent="dragOverTeaserTag = plate.tag"
                    @dragleave.prevent="onTeaserSlotDragLeave(plate.tag, $event)"
                    @drop.prevent="handleTeaserSlotDrop(plate.tag, $event)"
                    :class="dragOverTeaserTag === plate.tag
                      ? 'border-amber-500 ring-2 ring-amber-500/50 bg-amber-500/10'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-amber-500/60'"
                    class="group relative rounded-xl border overflow-hidden cursor-pointer transition flex flex-col select-none"
                  >
                    <input
                      type="file"
                      accept=".zip,image/*"
                      multiple
                      class="hidden"
                      @change="handleTeaserPlateUpload(plate.tag, $event)"
                    />
                    <div class="aspect-[9/16] max-h-[175px] w-full bg-slate-900/90 flex items-center justify-center overflow-hidden relative pointer-events-none">
                      <img
                        v-if="plate.url"
                        :src="plate.url"
                        :alt="plate.tag"
                        class="w-full h-full object-cover"
                      />
                      <div v-else class="flex flex-col items-center justify-center text-slate-400 space-y-1 p-2 text-center">
                        <Upload class="w-5 h-5 group-hover:text-amber-400 transition" />
                        <span class="text-[10px] font-mono">Drop or Click {{ plate.tag }}</span>
                      </div>
                      <span class="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono font-bold text-amber-300">
                        {{ plate.tag }}
                      </span>
                      <div
                        v-if="dragOverTeaserTag === plate.tag"
                        class="absolute inset-0 bg-amber-500/25 flex items-center justify-center"
                      >
                        <span class="px-2 py-1 rounded bg-black/85 text-[10px] font-mono font-bold text-amber-300">Drop {{ plate.tag }}</span>
                      </div>
                      <div
                        v-if="uploadingTeaserTag === plate.tag || isUploadingTeaserZip"
                        class="absolute inset-0 bg-black/70 flex items-center justify-center"
                      >
                        <Loader2 class="w-5 h-5 text-amber-400 animate-spin" />
                      </div>
                    </div>
                    <div class="p-2 space-y-0.5 border-t border-slate-200 dark:border-slate-800 pointer-events-none">
                      <div class="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400 truncate">{{ plate.stamp || plate.tag }}</div>
                      <div class="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-snug">{{ plate.voiceover }}</div>
                    </div>
                  </label>
                </div>

                <!-- Copyable Shorts/TikTok Metadata -->
                <div class="space-y-2.5 pt-1">
                  <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div class="min-w-0">
                      <div class="text-[10px] font-mono uppercase text-slate-400">Shorts / TikTok Title</div>
                      <div class="text-xs font-bold text-slate-900 dark:text-white truncate">{{ teaserData.title }}</div>
                    </div>
                    <button
                      @click="copyTeaserField('title', teaserData.title)"
                      class="shrink-0 px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-[11px] font-mono text-slate-700 dark:text-slate-200 hover:bg-amber-500 hover:text-white transition cursor-pointer"
                    >
                      {{ copiedTeaserField === 'title' ? 'Copied' : 'Copy' }}
                    </button>
                  </div>

                  <div class="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div class="min-w-0">
                      <div class="text-[10px] font-mono uppercase text-slate-400">Caption &amp; Hashtags</div>
                      <div class="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">{{ teaserData.caption }}</div>
                    </div>
                    <button
                      @click="copyTeaserField('caption', teaserData.caption)"
                      class="shrink-0 px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-[11px] font-mono text-slate-700 dark:text-slate-200 hover:bg-amber-500 hover:text-white transition cursor-pointer"
                    >
                      {{ copiedTeaserField === 'caption' ? 'Copied' : 'Copy' }}
                    </button>
                  </div>

                  <div class="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div class="min-w-0">
                      <div class="text-[10px] font-mono uppercase text-slate-400">Pinned Comment (Part 1 Funnel)</div>
                      <div class="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">{{ teaserData.pinnedComment }}</div>
                    </div>
                    <button
                      @click="copyTeaserField('pinnedComment', teaserData.pinnedComment)"
                      class="shrink-0 px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 text-[11px] font-mono text-slate-700 dark:text-slate-200 hover:bg-amber-500 hover:text-white transition cursor-pointer"
                    >
                      {{ copiedTeaserField === 'pinnedComment' ? 'Copied' : 'Copy' }}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <!-- END SUB-TAB 2 -->
      </div>
    </div>

    <!-- Multi-Episode Master Movie Omnibus Progress Modal -->
    <OmnibusProgressModal
      :show="isOmnibusModalOpen"
      :is-minimized="isOmnibusModalMinimized"
      :status="omnibusCompileStatus"
      :progress="omnibusProgress"
      :stage="omnibusStage"
      :message="omnibusMessage"
      :logs="omnibusLogs"
      :franchise-title="franchise?.name || route.params.id"
      :tier="selectedTier"
      :episode-list="selectedEpisodesList"
      :result="omnibusResult"
      @close="isOmnibusModalOpen = false"
      @minimize="isOmnibusModalMinimized = true"
      @maximize="isOmnibusModalMinimized = false"
      @toast="triggerToast($event.title, $event.message)"
    />

  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { 
  ArrowLeft, Layers, FileText, Sparkles, Mic, Film, 
  Crown, Youtube, Copy, Download, Check, Loader2, X, Trash2,
  Tag, ExternalLink, RefreshCw, Hash, ChevronDown, Zap, BookOpen, Upload
} from 'lucide-vue-next'
import {
  parseEntityMappingText,
  normalizeEntityMappingText,
  saveEntityMapToStorage,
  loadEntityMapFromStorage,
  getTagModeFromStorage,
  setTagModeToStorage
} from '../utils/entityMapper.js'
import { getFranchiseDefaultVaultDna } from '../utils/franchiseStyleHelper.js'
import OmnibusProgressModal from '../components/OmnibusProgressModal.vue'

const route = useRoute()
const franchise = ref(null)
const launchpadSubTab = ref('youtube') // 'youtube' | 'tiktok'

const currentClimaxEpisodeId = computed(() => {
  if (selectedPackageEpisode.value && selectedPackageEpisode.value !== 'omnibus_master' && selectedPackageEpisode.value !== 'omnibus_complete') {
    return selectedPackageEpisode.value
  }
  return availableEpisodes.value[0]?.id || ''
})

const teaserData = ref(null)
const isLoadingTeaser = ref(false)
const isCompilingTeaser = ref(false)
const uploadingTeaserTag = ref('')
const isUploadingTeaserZip = ref(false)
const dragOverTeaserTag = ref('')
const isDraggingTeaserDropzone = ref(false)
const copiedTeaserField = ref('')
const teaserError = ref('')

const loadTeaserShort = async () => {
  const franchiseId = route.params.id
  if (!franchiseId) return
  isLoadingTeaser.value = true
  teaserError.value = ''
  try {
    const res = await fetch(`/api/franchises/${encodeURIComponent(franchiseId)}/teaser-short`)
    if (res.ok) {
      teaserData.value = await res.json()
    }
  } catch (err) {
    console.error('Failed to load teaser short data:', err)
  } finally {
    isLoadingTeaser.value = false
  }
}

const copyTeaserField = async (field, text) => {
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    copiedTeaserField.value = field
    setTimeout(() => {
      if (copiedTeaserField.value === field) copiedTeaserField.value = ''
    }, 2000)
  } catch (err) {
    console.error('Copy failed:', err)
  }
}

const uploadSingleTeaserFile = async (tag, file) => {
  const franchiseId = route.params.id
  uploadingTeaserTag.value = tag
  teaserError.value = ''
  try {
    const base64Data = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
    const res = await fetch(`/api/franchises/${encodeURIComponent(franchiseId)}/teaser-short/upload-plate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tag, base64Data })
    })
    const json = await res.json()
    if (!res.ok) throw new Error(json.error || 'Upload failed')
    teaserData.value = json
  } catch (err) {
    teaserError.value = err.message
  } finally {
    uploadingTeaserTag.value = ''
  }
}

const uploadTeaserZipFile = async (zipFile) => {
  const franchiseId = route.params.id
  isUploadingTeaserZip.value = true
  teaserError.value = ''
  try {
    const zipBase64 = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(zipFile)
    })
    const res = await fetch(`/api/franchises/${encodeURIComponent(franchiseId)}/teaser-short/upload-zip`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zipBase64 })
    })
    const json = await res.json()
    if (!res.ok) throw new Error(json.error || 'ZIP extraction failed')
    teaserData.value = json
  } catch (err) {
    teaserError.value = err.message
  } finally {
    isUploadingTeaserZip.value = false
  }
}

const uploadBatchTeaserFiles = async (files, fallbackStartTag = null) => {
  const allFiles = Array.from(files || []).filter(Boolean)
  if (!allFiles.length) return

  // 1. Check for .ZIP archive first (matches Prompt Matrix batch UX)
  const zipFile = allFiles.find(f => f.name.toLowerCase().endsWith('.zip'))
  if (zipFile) {
    await uploadTeaserZipFile(zipFile)
    return
  }

  // 2. Match images by MIME type OR file extension (Windows drops can have empty file.type)
  const imageFiles = allFiles.filter(f =>
    (f.type && f.type.startsWith('image/')) || /\.(jpe?g|png|webp)$/i.test(f.name || '')
  )
  if (!imageFiles.length) {
    teaserError.value = 'Unsupported file type. Drop a .ZIP archive or JPG/PNG/WEBP image(s).'
    return
  }

  if (imageFiles.length === 1 && fallbackStartTag) {
    await uploadSingleTeaserFile(fallbackStartTag, imageFiles[0])
    return
  }

  const allTags = ['SHORT_01', 'SHORT_02', 'SHORT_03', 'SHORT_04', 'SHORT_05', 'SHORT_06']
  const usedTags = new Set()
  const assignments = []

  // First pass: match filenames containing SHORT_01..06 or 01..06
  for (const file of imageFiles) {
    const match = file.name.match(/(?:short[_\-\s]*)?0?([1-6])(?:\D|$)/i)
    if (match) {
      const matchedTag = `SHORT_0${match[1]}`
      if (!usedTags.has(matchedTag)) {
        usedTags.add(matchedTag)
        assignments.push({ tag: matchedTag, file })
        continue
      }
    }
    assignments.push({ tag: null, file })
  }

  // Second pass: fill remaining files into empty slots first, then sequential slots
  const emptyTags = (teaserData.value?.plates || [])
    .filter(p => !p.exists && !usedTags.has(p.tag))
    .map(p => p.tag)
  const fallbackPool = [...emptyTags, ...allTags.filter(t => !usedTags.has(t) && !emptyTags.includes(t))]

  for (const item of assignments) {
    if (!item.tag && fallbackPool.length) {
      item.tag = fallbackPool.shift()
    }
  }

  for (const item of assignments) {
    if (item.tag) {
      await uploadSingleTeaserFile(item.tag, item.file)
    }
  }
}

const handleTeaserPlateUpload = async (tag, event) => {
  const files = event?.target?.files
  if (!files || !files.length) return
  await uploadBatchTeaserFiles(files, tag)
  if (event?.target) event.target.value = ''
}

const handleTeaserDropzoneInput = async (event) => {
  const files = event?.target?.files
  if (!files || !files.length) return
  await uploadBatchTeaserFiles(files, null)
  if (event?.target) event.target.value = ''
}

const onTeaserDropzoneDragLeave = (event) => {
  if (!event.currentTarget.contains(event.relatedTarget)) {
    isDraggingTeaserDropzone.value = false
  }
}

const onTeaserSlotDragLeave = (tag, event) => {
  if (!event.currentTarget.contains(event.relatedTarget) && dragOverTeaserTag.value === tag) {
    dragOverTeaserTag.value = ''
  }
}

const handleTeaserSlotDrop = async (tag, event) => {
  isDraggingTeaserDropzone.value = false
  dragOverTeaserTag.value = ''
  const files = event?.dataTransfer?.files
  if (!files || !files.length) return
  await uploadBatchTeaserFiles(files, tag)
}

const handleTeaserGridDrop = async (event) => {
  isDraggingTeaserDropzone.value = false
  dragOverTeaserTag.value = ''
  const files = event?.dataTransfer?.files
  if (!files || !files.length) return
  await uploadBatchTeaserFiles(files, null)
}

const compileTeaserShort = async () => {
  const franchiseId = route.params.id
  if (!franchiseId) return
  isCompilingTeaser.value = true
  teaserError.value = ''
  try {
    const res = await fetch(`/api/franchises/${encodeURIComponent(franchiseId)}/teaser-short/compile`, {
      method: 'POST'
    })
    const json = await res.json()
    if (!res.ok) throw new Error(json.error || 'Compilation failed')
    teaserData.value = json
  } catch (err) {
    teaserError.value = err.message
  } finally {
    isCompilingTeaser.value = false
  }
}

const selectTikTokSubTab = () => {
  launchpadSubTab.value = 'tiktok'
  loadTeaserShort()
}

const activeTab = ref(route.query.tab || 'episodes')
const vaultFilter = ref('all')
const models = ref([])
const selectedTier = ref('tier2')
const selectedEpisodes = ref([])
const isCompilingOmnibus = ref(false)
const isOmnibusModalOpen = ref(false)
const isOmnibusModalMinimized = ref(false)
const omnibusEnableSfx = ref(false)
const omnibusEnableImpactMotion = ref(false)
const omnibusCompileStatus = ref('idle')
const omnibusProgress = ref(0)
const omnibusStage = ref('discovery')
const omnibusMessage = ref('')
const omnibusLogs = ref([])
const omnibusResult = ref(null)
let omnibusPollTimer = null

// Split compilation mode: "fast_stitch" | "compile_and_stitch"
const isCompileDropdownOpen = ref(false)
const activeCompileMode = ref('fast_stitch')

const selectCompileMode = (mode) => {
  activeCompileMode.value = mode
  isCompileDropdownOpen.value = false
}

const selectedEpisodesList = computed(() => {
  return selectedEpisodes.value.map(epId => {
    const epObj = availableEpisodes.value?.find(e => e.id === epId)
    return {
      id: epId,
      title: epObj?.title || epId.replace(/^EP\d+_+/i, '').replace(/_/g, ' '),
      durationFormatted: epObj?.telemetry?.formattedDuration || ''
    }
  })
})

const selectedPackageEpisode = ref('')
const pkgData = ref(null)
const omnibusFiles = ref([])
const compiledReleases = ref([])

const selectedCompiledRelease = computed(() => {
  if (!compiledReleases.value.length) return null
  return compiledReleases.value.find(r => r.id === selectedPackageEpisode.value) || compiledReleases.value[0]
})

const isActPartModel = computed(() => {
  if (selectedCompiledRelease.value) return Boolean(selectedCompiledRelease.value.isDiscreteAct)
  const seriesId = String(route.params.id || franchise.value?.id || franchise.value?.folder || '')
  const seriesNumMatch = seriesId.match(/Series_0*(\d+)/i)
  return seriesNumMatch ? parseInt(seriesNumMatch[1], 10) >= 7 : false
})

// Dynamic Thumbnail Badge Engine (Client-Side Canvas Compositing)
const activeThumbnailBadge = ref('PART 1')
const activeDropdownCard = ref(null)
const isDownloadingThumb = ref(false)

const dynamicBadgeOptions = computed(() => {
  const rel = selectedCompiledRelease.value
  const options = []
  const seen = new Set()
  const addOpt = (id, label, badgeText) => {
    if (seen.has(badgeText)) return
    seen.add(badgeText)
    options.push({ id, label, badgeText })
  }

  if (rel) {
    const pad2 = n => String(n).padStart(2, '0')
    addOpt('suggested', `⚡ Recommended (${rel.badgeSuggestion})`, rel.badgeSuggestion)
    addOpt('ep_range', `🟡 EP ${pad2(rel.startEp)} - ${pad2(rel.endEp)}`, `EP ${pad2(rel.startEp)} - ${pad2(rel.endEp)}`)
    addOpt('num_range', `🟡 ${rel.startEp} - ${rel.endEp}`, `${rel.startEp} - ${rel.endEp}`)
    addOpt('part_n', `⚡ PART ${rel.partNumber || rel.actNumber}`, `PART ${rel.partNumber || rel.actNumber}`)
    addOpt('act_n', `🎬 Act ${rel.actNumber}`, `Act ${rel.actNumber}`)
  } else {
    addOpt('part_1', '⚡ Part 1 (Act 1 Feature)', 'PART 1')
  }

  addOpt('complete', '🏆 Complete (Full Story Marathon)', 'COMPLETE')
  addOpt('clean', '🌟 Clean (No Badge / Textless)', '')
  return options
})

const toggleDownloadMenu = (cardId) => {
  activeDropdownCard.value = activeDropdownCard.value === cardId ? null : cardId
}

const selectBadgeAndDownload = (variant, badgeText) => {
  activeThumbnailBadge.value = badgeText
  activeDropdownCard.value = null
  downloadDynamicThumbnail(variant, badgeText)
}

const generateYellowBadgeSvgMarkup = (badgeText) => {
  const cleanBadge = (badgeText || '').trim()
  const posX = 60
  const posY = 60
  const charWidth = 36
  const padX = 36
  const mainWidth = Math.max(220, cleanBadge.length * charWidth + padX * 2)
  const mainHeight = 92

  return `<svg width="1920" height="1080" viewBox="0 0 1920 1080" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="yellowBingeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#fef08a" />
        <stop offset="45%" stop-color="#facc15" />
        <stop offset="100%" stop-color="#eab308" />
      </linearGradient>
      <filter id="badgeShadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="10" stdDeviation="16" flood-color="#000000" flood-opacity="0.9" />
        <feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#000000" flood-opacity="0.65" />
      </filter>
    </defs>
    <g filter="url(#badgeShadow)">
      <rect x="${posX - 3}" y="${posY - 3}" width="${mainWidth + 6}" height="${mainHeight + 6}" rx="24" fill="#09090b" stroke="rgba(255,255,255,0.5)" stroke-width="3" />
      <rect x="${posX}" y="${posY}" width="${mainWidth}" height="${mainHeight}" rx="22" fill="url(#yellowBingeGrad)" />
      <rect x="${posX + 4}" y="${posY + 4}" width="${mainWidth - 8}" height="${mainHeight / 2 - 4}" rx="18" fill="rgba(255,255,255,0.25)" />
      <text x="${posX + mainWidth / 2}" y="${posY + 65}" font-family="'Montserrat', 'Arial Black', Impact, -apple-system, sans-serif" font-size="56" font-weight="900" letter-spacing="2" fill="#09090b" text-anchor="middle">${cleanBadge}</text>
    </g>
  </svg>`
}

const downloadDynamicThumbnail = async (variant, badgeText = '') => {
  try {
    isDownloadingThumb.value = true
    const rawUrl = variant.url || `/api/episodes/${franchise.value?.folder || route.params.id}/${selectedPackageEpisode.value}/thumbnails/${variant.filename}`
    const textlessUrl = rawUrl.replace(/\.jpg$/i, '_Textless.jpg')

    const img = new Image()
    img.crossOrigin = 'anonymous'

    await new Promise((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => {
        img.src = rawUrl
        img.onload = () => resolve()
        img.onerror = () => reject(new Error('Failed to load image asset'))
      }
      img.src = textlessUrl
    })

    const canvas = document.createElement('canvas')
    canvas.width = 1920
    canvas.height = 1080
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, 0, 0, 1920, 1080)

    if (badgeText && badgeText.trim()) {
      const svgMarkup = generateYellowBadgeSvgMarkup(badgeText)
      const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' })
      const svgUrl = URL.createObjectURL(svgBlob)
      const svgImg = new Image()
      await new Promise((resolve, reject) => {
        svgImg.onload = () => {
          ctx.drawImage(svgImg, 0, 0, 1920, 1080)
          URL.revokeObjectURL(svgUrl)
          resolve()
        }
        svgImg.onerror = reject
        svgImg.src = svgUrl
      })
    }

    canvas.toBlob((blob) => {
      if (!blob) throw new Error('Canvas render failed')
      const safeBadge = badgeText ? `Badge_${badgeText.replace(/[^a-zA-Z0-9_-]/g, '')}` : 'Clean'
      const filename = `${franchise.value?.name ? franchise.value.name.replace(/\s+/g, '_') : 'Series'}_${variant.id || 'Concept'}_${safeBadge}.jpg`

      const downloadUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = downloadUrl
      a.download = filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(downloadUrl)

      triggerToast('Thumbnail Exported', `${filename} (${(blob.size / 1024).toFixed(1)} KB) ready!`)
      isDownloadingThumb.value = false
    }, 'image/jpeg', 0.92)

  } catch (err) {
    console.error('Download error:', err)
    triggerToast('Export Error', err.message || 'Failed to render dynamic thumbnail')
    isDownloadingThumb.value = false
  }
}


// In-app Toast System
const toast = ref({
  show: false,
  title: '',
  message: ''
})
let toastTimer = null

const triggerToast = (title, message) => {
  clearTimeout(toastTimer)
  toast.value = { show: true, title, message }
  toastTimer = setTimeout(() => {
    toast.value.show = false
  }, 4000)
}

const displayedTitles = computed(() => {
  if (pkgData.value?.titles && pkgData.value.titles.length > 0) {
    return pkgData.value.titles
  }
  const cleanName = (franchise.value?.name || route.params.id || 'Active Series')
    .replace(/^Series_\d+_/i, '')
    .replace(/_/g, ' ')
    .trim()
  const canon = pkgData.value?.canonicalTitle || cleanName
  return [
    {
      archetype: isActPartModel.value ? 'Locked Act 1 Feature Title (Part 1)' : 'Locked Canonical Title (Episode 1)',
      title: `${isActPartModel.value ? '(Part 1)' : '(Episode 1)'} ${canon}`,
      ctrScore: '99%',
      charCount: `${isActPartModel.value ? '(Part 1)' : '(Episode 1)'} ${canon}`.length,
      isCompliant: `${isActPartModel.value ? '(Part 1)' : '(Episode 1)'} ${canon}`.length <= 100
    },
    {
      archetype: 'Underdog Awakening Hook',
      title: `Mocked As The Weakest, He Awakens A Forbidden Power: ${canon}`,
      ctrScore: '97%',
      charCount: `Mocked As The Weakest, He Awakens A Forbidden Power: ${canon}`.length,
      isCompliant: `Mocked As The Weakest, He Awakens A Forbidden Power: ${canon}`.length <= 100
    },
    {
      archetype: 'Sovereign Climax Hook',
      title: `When Everyone Left Him Behind, He Re-Forged The World: ${canon}`,
      ctrScore: '95%',
      charCount: `When Everyone Left Him Behind, He Re-Forged The World: ${canon}`.length,
      isCompliant: `When Everyone Left Him Behind, He Re-Forged The World: ${canon}`.length <= 100
    }
  ]
})

const loadFranchise = async () => {
  try {
    const res = await fetch('/api/franchises')
    const list = await res.json()
    franchise.value = list.find(f => f.id === route.params.id)
    if (availableEpisodes.value.length) {
      const actsList = groupedActs.value
      const latestCompiledAct = [...actsList].reverse().find(a => a.hasCompiledAct)
      const latestReadyAct = [...actsList].reverse().find(a => a.episodes.some(e => e.hasCompiledVideo))
      const defaultAct = latestCompiledAct || latestReadyAct || actsList[0]
      if (defaultAct) {
        selectedEpisodes.value = defaultAct.episodes.filter(e => e.hasCompiledVideo).map(e => e.id)
      } else {
        selectedEpisodes.value = compiledEpisodes.value.map(e => e.id)
      }
      const visibleActs = pipelineActs.value
      const activeAct = visibleActs.find(a => !isCompletedOrPrunedAct(a)) || visibleActs[visibleActs.length - 1]
      expandedActs.value = activeAct ? [activeAct.actNumber] : []
    }
    await loadOmnibusFiles()
  } catch (err) {
    console.error(err)
  }
}

const loadModels = async () => {
  try {
    const res = await fetch(`/api/franchises/${route.params.id}/character-models`)
    models.value = await res.json()
  } catch (err) {
    console.error(err)
  }
}

const omnibusMetadata = ref(null)

const loadCompiledReleases = async (preferredFilename = '') => {
  try {
    const res = await fetch(`/api/franchises/${route.params.id}/compiled-releases`)
    if (!res.ok) return
    const releases = await res.json()
    compiledReleases.value = Array.isArray(releases) ? releases : []

    if (compiledReleases.value.length === 0) {
      selectedPackageEpisode.value = ''
      pkgData.value = null
      omnibusMetadata.value = null
      return
    }

    const preferred = preferredFilename
      ? compiledReleases.value.find(r => r.filename === preferredFilename || r.id === preferredFilename)
      : null
    const stillValid = compiledReleases.value.find(r => r.id === selectedPackageEpisode.value)
    const target = preferred || stillValid || compiledReleases.value[0]
    selectedPackageEpisode.value = target.id
    activeThumbnailBadge.value = target.badgeSuggestion || `PART ${target.partNumber || 1}`
    await loadPackagingData()
  } catch (err) {
    console.error('Error loading compiled releases:', err)
  }
}

const loadPackagingData = async () => {
  if (!selectedPackageEpisode.value) {
    pkgData.value = null
    return
  }
  try {
    const res = await fetch(`/api/franchises/${route.params.id}/compiled-package?releaseId=${encodeURIComponent(selectedPackageEpisode.value)}`)
    const pkg = await res.json()
    if (pkg.empty) {
      pkgData.value = null
      omnibusMetadata.value = null
      return
    }
    omnibusMetadata.value = pkg.actMetadata || null
    activeThumbnailBadge.value = pkg.partBadgeText || selectedCompiledRelease.value?.badgeSuggestion || ''
    pkgData.value = pkg
  } catch (e) {
    console.error('Failed to load compiled release package data:', e)
  }
}

const onCompiledThumbFileSelected = async (event, variantId) => {
  const file = event?.target?.files?.[0]
  if (!file || !selectedPackageEpisode.value) return
  try {
    const base64Data = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
    const res = await fetch(`/api/franchises/${route.params.id}/compiled-thumbnail`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        releaseId: selectedPackageEpisode.value,
        variantId,
        base64Data
      })
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || 'Upload failed')
    triggerToast('Thumbnail Uploaded', `${data.filename} (${data.fileSizeFormatted}) saved`)
    await loadPackagingData()
  } catch (err) {
    triggerToast('Upload Error', err.message)
  } finally {
    if (event?.target) event.target.value = ''
  }
}

const loadOmnibusFiles = async (preferredFilename = '') => {
  try {
    const res = await fetch(`/api/franchises/${route.params.id}/omnibus-files`)
    if (res.ok) {
      omnibusFiles.value = await res.json()
    }
  } catch (err) {
    console.error('Error loading omnibus files:', err)
  }
  await loadCompiledReleases(preferredFilename)
}

const availableEpisodes = computed(() => {
  if (!franchise.value?.episodes) return []
  const seenPrefixes = new Set()
  return franchise.value.episodes.filter(ep => {
    const prefix = ep.id.slice(0, 4).toUpperCase()
    if (seenPrefixes.has(prefix)) return false
    seenPrefixes.add(prefix)
    return true
  })
})

const compiledEpisodes = computed(() => {
  return availableEpisodes.value.filter(ep => ep.hasCompiledVideo)
})

const hideLoggedPipeline = ref(true)
const showIncompleteCompiler = ref(false)

const isCompletedOrPrunedAct = (act) => {
  if (!act || !act.episodes?.length) return false
  const allPruned = act.episodes.every(e => e.isPrunedVideo)
  const allLoggedCompiled = act.compiledCount >= act.plannedCount && act.episodes.every(e => e.isLoggedCompiled || e.isPrunedVideo)
  return allPruned || allLoggedCompiled || Boolean(act.hasCompiledAct)
}

const activePipelineActs = computed(() => {
  const acts = groupedActs.value
  if (acts.length === 0) return []
  const inProgress = acts.filter(a => !isCompletedOrPrunedAct(a))
  if (inProgress.length > 0) return inProgress
  return [acts[acts.length - 1]]
})

const hiddenPipelineActsCount = computed(() => {
  return Math.max(0, groupedActs.value.length - activePipelineActs.value.length)
})

const hiddenCompilerCount = computed(() => {
  return availableEpisodes.value.filter(ep => !ep.hasCompiledVideo).length
})

const pipelineActs = computed(() => {
  if (!hideLoggedPipeline.value) return groupedActs.value
  return activePipelineActs.value
})

const compilerActs = computed(() => {
  if (showIncompleteCompiler.value) return groupedActs.value
  return groupedActs.value
    .map(a => ({ ...a, episodes: a.episodes.filter(e => e.hasCompiledVideo) }))
    .filter(a => a.episodes.length > 0)
})

const episode1 = computed(() => {
  return availableEpisodes.value.find(ep => /EP0*1/i.test(ep.id)) || availableEpisodes.value[0] || null
})

const groupedActs = computed(() => {
  const epMap = new Map(availableEpisodes.value.map(e => [e.id, e]))
  const rawActs = franchise.value?.acts || []
  if (rawActs.length > 0) {
    return rawActs.map(a => {
      const episodes = (a.episodeIds || []).map(id => epMap.get(id)).filter(Boolean)
      const plannedCount = (a.startEp != null && a.endEp != null)
        ? Math.max(episodes.length, a.endEp - a.startEp + 1)
        : episodes.length
      const compiledCount = episodes.filter(e => e.hasCompiledVideo || e.isLoggedCompiled).length
      return { ...a, episodes, plannedCount, compiledCount }
    }).filter(a => a.episodes.length > 0)
  }
  if (availableEpisodes.value.length === 0) return []
  const chunks = []
  for (let i = 0; i < availableEpisodes.value.length; i += 3) {
    const eps = availableEpisodes.value.slice(i, i + 3)
    const num = Math.floor(i / 3) + 1
    chunks.push({
      actNumber: num,
      title: `Act ${num}`,
      rangeLabel: `EP${String(i + 1).padStart(2, '0')}–EP${String(i + eps.length).padStart(2, '0')}`,
      episodes: eps,
      plannedCount: eps.length,
      compiledCount: eps.filter(e => e.hasCompiledVideo || e.isLoggedCompiled).length,
      hasCompiledAct: false
    })
  }
  return chunks
})

const detectedSelectedAct = computed(() => {
  if (!selectedEpisodes.value.length) return null
  const selSet = new Set(selectedEpisodes.value)
  return groupedActs.value.find(a => a.episodes.some(e => selSet.has(e.id))) || null
})

const expandedActs = ref([])

const toggleActAccordion = (actNumber) => {
  if (expandedActs.value.includes(actNumber)) {
    expandedActs.value = expandedActs.value.filter(n => n !== actNumber)
  } else {
    expandedActs.value = [...expandedActs.value, actNumber]
  }
}

const selectActEpisodes = (act) => {
  selectedEpisodes.value = act.episodes.filter(e => e.hasCompiledVideo).map(e => e.id)
}

const currentSelectedEpisode = computed(() => {
  if (!selectedPackageEpisode.value || selectedPackageEpisode.value.startsWith('omnibus') || selectedPackageEpisode.value.startsWith('act_')) return null
  return availableEpisodes.value.find(e => e.id === selectedPackageEpisode.value) || null
})

const currentSelectedEpisodeVideoDownloadUrl = computed(() => {
  if (selectedCompiledRelease.value && selectedCompiledRelease.value.hasVideoOnDisk === false) return null
  const fId = franchise.value?.folder || route.params.id
  const filename = pkgData.value?.compiledFilename || selectedCompiledRelease.value?.filename
  if (filename) {
    return `/api/franchises/${fId}/omnibus-stream?file=${encodeURIComponent(filename)}&download=1`
  }
  return null
})

const currentSelectedEpisodeVideoFilename = computed(() => {
  return pkgData.value?.compiledFilename || selectedCompiledRelease.value?.filename || 'Master_Omnibus_1080p.mp4'
})

const currentSelectedEpisodeVideoSize = computed(() => {
  return pkgData.value?.formattedDuration || selectedCompiledRelease.value?.totalDurationFormatted || '1080p'
})

const isVerticalFormat = computed(() => {
  const fmt = franchise.value?.format || franchise.value?.bibleDirectives?.format || ''
  if (fmt.includes('9:16')) return true
  if (fmt.includes('16:9')) return false
  return false
})

const selectedEpisodeFilter = ref('all')

const episodeScopedModels = computed(() => {
  if (selectedEpisodeFilter.value === 'all') return models.value
  const targetEp = selectedEpisodeFilter.value.toLowerCase()
  return models.value.filter(m => {
    if (Array.isArray(m.episodes) && m.episodes.length > 0) {
      return m.episodes.some(ep => ep.toLowerCase().includes(targetEp) || targetEp.includes(ep.toLowerCase()))
    }
    return /protagonist/i.test(m.category || '')
  })
})

const getEpisodeModelCount = (epId) => {
  if (!epId) return 0
  const targetEp = epId.toLowerCase()
  return models.value.filter(m => {
    if (Array.isArray(m.episodes) && m.episodes.length > 0) {
      return m.episodes.some(ep => ep.toLowerCase().includes(targetEp) || targetEp.includes(ep.toLowerCase()))
    }
    return /protagonist/i.test(m.category || '')
  }).length
}

const filteredModels = computed(() => {
  const base = episodeScopedModels.value
  const cat = (m) => (m.category || '').toLowerCase()
  const typ = (m) => (m.type || '').toLowerCase()
  if (vaultFilter.value === 'all') return base
  if (vaultFilter.value === 'protagonist') {
    return base.filter(m => cat(m) === 'protagonist')
  }
  if (vaultFilter.value === 'antagonist') {
    return base.filter(m => ['antagonist', 'boss', 'minion'].includes(cat(m)))
  }
  if (vaultFilter.value === 'item') {
    return base.filter(m =>
      ['item', 'weapon', 'weapons', 'artifact', 'artifacts', 'prop', 'props', 'vehicle'].includes(typ(m)) ||
      ['item', 'weapon', 'weapons', 'artifact', 'artifacts', 'prop', 'props', 'vehicle'].includes(cat(m))
    )
  }
  if (vaultFilter.value === 'locations') {
    return base.filter(m =>
      typ(m) === 'location' ||
      ['location', 'locations', 'world setting'].includes(cat(m))
    )
  }
  return base
})

const copiedVaultId = ref(null)
const copiedVaultType = ref(null)
const dragOverModelId = ref(null)
const uploadingModelId = ref(null)

const getCategoryBadgeClass = (category) => {
  const cat = (category || '').toLowerCase()
  if (cat.includes('protagonist')) return 'bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-800'
  if (cat.includes('antagonist')) return 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800'
  if (cat.includes('supporting')) return 'bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-800'
  if (cat.includes('weapon')) return 'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800'
  if (cat.includes('artifact')) return 'bg-violet-100 dark:bg-violet-950/80 text-violet-700 dark:text-violet-300 border-violet-300 dark:border-violet-800'
  if (cat.includes('prop')) return 'bg-cyan-100 dark:bg-cyan-950/80 text-cyan-700 dark:text-cyan-300 border-cyan-300 dark:border-cyan-800'
  return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
}

const copyVaultName = async (model) => {
  if (!model) return
  const cleanName = model.flowName || model.token?.replace(/[@{}]/g, '') || model.name
  try {
    await navigator.clipboard.writeText(cleanName)
    copiedVaultId.value = model.id
    copiedVaultType.value = 'name'
    triggerToast('Flow Name Copied', cleanName)
    setTimeout(() => {
      if (copiedVaultId.value === model.id && copiedVaultType.value === 'name') {
        copiedVaultId.value = null
        copiedVaultType.value = null
      }
    }, 2000)
  } catch (err) {
    console.error('Clipboard error:', err)
  }
}

const copyVaultToken = async (model) => {
  if (!model) return
  const tokenText = model.token || `@{${model.name}}`
  try {
    await navigator.clipboard.writeText(tokenText)
    copiedVaultId.value = model.id
    copiedVaultType.value = 'token'
    triggerToast('Token Copied', tokenText)
    setTimeout(() => {
      if (copiedVaultId.value === model.id && copiedVaultType.value === 'token') {
        copiedVaultId.value = null
        copiedVaultType.value = null
      }
    }, 2000)
  } catch (err) {
    console.error('Clipboard error:', err)
  }
}

const copyVaultPrompt = async (model) => {
  if (!model) return
  let promptText = model.generationPrompt
  if (!promptText) {
    const rawDna = model.fullDna || model.dnaAnchor || model.description || model.name
    const cleanDna = rawDna.replace(/^@\{[^}]+\},\s*/, '')
    const isVert = isVerticalFormat.value
    const aspectLabel = isVert ? 'vertical 9:16' : 'horizontal 16:9 widescreen'
    const franchiseId = franchise.value?.folder || route.params.id
    const styleDirective = getFranchiseDefaultVaultDna(franchiseId, model.name)
    const cat = (model.category || model.type || model.kind || '').toLowerCase()

    if (cat.includes('location') || cat.includes('zone')) {
      promptText = `${aspectLabel} environment establishing reference plate, completely unpopulated, zero humans, zero characters. ${cleanDna}. ${styleDirective}, completely textless artwork, no speech bubbles, no watermarks.`
    } else if (model.isItem || cat.includes('weapon') || cat.includes('item') || cat.includes('artifact') || cat.includes('relic') || cat.includes('system ui') || cat.includes('interface') || cat.includes('apparatus') || cat.includes('accessory')) {
      promptText = `${aspectLabel} prop still-life reference plate on a clean neutral studio background, completely unpopulated, zero humans, zero hands. ${cleanDna}. ${styleDirective}, completely textless artwork, no labels, no borders.`
    } else {
      promptText = `${aspectLabel} character reference plate on a clean neutral light-gray studio background, upright standing pose with arms relaxed at sides, empty hands, zero weapons, zero combat poses. ${cleanDna}. ${styleDirective}, completely textless artwork, no speech bubbles, no borders.`
    }
  }
  try {
    await navigator.clipboard.writeText(promptText)
    copiedVaultId.value = model.id
    copiedVaultType.value = 'prompt'
    triggerToast('Full Generation Prompt Copied', model.name)
    setTimeout(() => {
      if (copiedVaultId.value === model.id && copiedVaultType === 'prompt') {
        copiedVaultId.value = null
        copiedVaultType.value = null
      }
    }, 2000)
  } catch (err) {
    console.error('Clipboard error:', err)
  }
}

const copyVaultDna = async (model) => {
  if (!model) return
  const textToCopy = model.fullDna || model.dnaAnchor || model.description || getFranchiseDefaultVaultDna(franchise.value?.folder || route.params.id, model.name)
  try {
    await navigator.clipboard.writeText(textToCopy)
    copiedVaultId.value = model.id
    copiedVaultType.value = 'dna'
    triggerToast('DNA Anchor Copied', model.name)
    setTimeout(() => {
      if (copiedVaultId.value === model.id && copiedVaultType.value === 'dna') {
        copiedVaultId.value = null
        copiedVaultType.value = null
      }
    }, 2000)
  } catch (err) {
    console.error('Clipboard error:', err)
  }
}

const downloadVaultPlate = async (model) => {
  if (!model) return
  try {
    const res = await fetch(model.url)
    const blob = await res.blob()
    const blobUrl = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = blobUrl
    a.download = model.filename || `${model.name.replace(/\s+/g, '_')}.jpg`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    window.URL.revokeObjectURL(blobUrl)
    triggerToast('Downloaded Plate', model.filename || model.name)
  } catch (err) {
    console.error('Download error:', err)
  }
}

const triggerBrowseFileInput = (modelId) => {
  const input = document.getElementById(`plate-file-input-${modelId}`)
  if (input) input.click()
}

const handleFileChange = (e, model) => {
  const file = e.target.files?.[0]
  if (file) {
    uploadPlateImageFile(file, model)
  }
  e.target.value = ''
}

const extractDraggedImageUrl = (dt) => {
  if (!dt) return null
  const html = dt.getData('text/html')
  if (html) {
    const match = html.match(/<img[^>]+src=["']([^"']+)["']/i)
    if (match?.[1]) return match[1].replace(/&amp;/g, '&')
  }
  const uriList = dt.getData('text/uri-list')
  if (uriList) {
    const first = uriList.split(/\r?\n/).find(line => line && !line.startsWith('#'))
    if (first) return first.trim()
  }
  const text = dt.getData('text/plain')?.trim()
  if (text && /^(https?:\/\/|data:image\/|blob:)/i.test(text)) return text
  return null
}

const sendPlatePayload = async (model, payload) => {
  uploadingModelId.value = model.id
  try {
    const franchiseId = franchise.value?.folder || route.params.id
    const res = await fetch(`/api/franchises/${franchiseId}/character-models/${model.id}/upload-plate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, filename: model.filename })
    })
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      throw new Error(errData.error || `HTTP ${res.status}`)
    }
    const result = await res.json()
    model.hasPlate = true
    model.filename = result.filename
    model.url = result.url
    triggerToast('Plate Updated', `Reference plate for ${model.name} was successfully updated.`)
  } catch (err) {
    console.error('Failed to upload character plate:', err)
    triggerToast('Upload Failed', err.message)
  } finally {
    uploadingModelId.value = null
  }
}

const handleDropPlate = async (e, model) => {
  dragOverModelId.value = null
  const file = e.dataTransfer?.files?.[0]
  if (file) {
    uploadPlateImageFile(file, model)
    return
  }

  const draggedUrl = extractDraggedImageUrl(e.dataTransfer)
  if (!draggedUrl) {
    triggerToast('Drop Error', 'No image file or URL detected. Drag directly from Google Flow or drop a file.')
    return
  }

  if (draggedUrl.startsWith('data:image/')) {
    await sendPlatePayload(model, { base64Data: draggedUrl })
  } else if (draggedUrl.startsWith('blob:')) {
    try {
      const blob = await fetch(draggedUrl).then(r => r.blob())
      uploadPlateImageFile(new File([blob], 'flow_plate.png', { type: blob.type || 'image/png' }), model)
    } catch (err) {
      triggerToast('Drop Error', 'Could not read blob image from browser drag. Save & drop file instead.')
    }
  } else {
    await sendPlatePayload(model, { imageUrl: draggedUrl })
  }
}

const uploadPlateImageFile = (file, model) => {
  if (!file || !file.type.startsWith('image/')) {
    triggerToast('Upload Error', 'Please drop a valid image file (JPG, PNG, WEBP)')
    return
  }

  uploadingModelId.value = model.id
  const reader = new FileReader()
  reader.onload = async (event) => {
    await sendPlatePayload(model, { base64Data: event.target.result })
  }
  reader.onerror = () => {
    uploadingModelId.value = null
    triggerToast('Upload Error', 'Failed to read image file')
  }
  reader.readAsDataURL(file)
}

// Google Flow Entity ID Mapping State
const entityMapRawText = ref('')
const parsedEntities = ref({})
const promptTagMode = ref('token') // 'token' | 'uuid'
const isSavingEntityMap = ref(false)
const isEntityMapperAccordionOpen = ref(true)

const entityCount = computed(() => Object.keys(parsedEntities.value).length)

const getModelUuid = (model) => {
  if (!model) return null
  const candidates = [
    model.flowName, 
    model.name, 
    model.id, 
    model.token ? model.token.replace(/[@{}]/g, '') : null
  ].filter(Boolean)
  
  for (const c of candidates) {
    if (parsedEntities.value[c]) return parsedEntities.value[c]
    const stripped = c.replace(/^(Boss|Character|Commander|Lord|Instructor|Director):\s*/i, '').trim()
    if (parsedEntities.value[stripped]) return parsedEntities.value[stripped]
  }
  return null
}

const syncEntityMapping = async () => {
  const result = parseEntityMappingText(entityMapRawText.value)
  // Automatically format the textarea with clean individual lines
  if (result.normalizedText && result.normalizedText !== entityMapRawText.value) {
    entityMapRawText.value = result.normalizedText
  }

  parsedEntities.value = result.entities
  saveEntityMapToStorage(route.params.id, entityMapRawText.value, result.entities)
  
  let charactersUpdated = 0
  let matricesUpdated = 0

  try {
    isSavingEntityMap.value = true
    const res = await fetch(`/api/franchises/${route.params.id}/flow-entities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rawText: entityMapRawText.value, entities: result.entities })
    })
    if (res.ok) {
      const data = await res.json()
      charactersUpdated = data.charactersUpdated || 0
      matricesUpdated = data.matricesUpdated || 0
    }
  } catch (e) {
    console.warn('Failed to persist flow entities to server:', e)
  } finally {
    isSavingEntityMap.value = false
  }

  // Refresh character models from server to reflect synced flowUuid
  await loadModels()

  const cascadeInfo = (charactersUpdated > 0 || matricesUpdated > 0)
    ? ` • Cascaded to ${charactersUpdated} vault models & ${matricesUpdated} prompt matrices`
    : ''

  triggerToast(
    'Flow Entity IDs Synchronized',
    `Mapped ${result.count} entities${cascadeInfo}! Mode: ${promptTagMode.value === 'uuid' ? '@UUID' : '@{Token}'}`
  )
}

const handleEntityMapPaste = () => {
  setTimeout(() => {
    const result = parseEntityMappingText(entityMapRawText.value)
    if (result.normalizedText && result.normalizedText !== entityMapRawText.value) {
      entityMapRawText.value = result.normalizedText
      triggerToast('Auto-Formatted Paste', `Reformatted ${result.count} entities into clean lines!`)
    }
  }, 50)
}

const prettifyEntityMapping = () => {
  const result = parseEntityMappingText(entityMapRawText.value)
  if (result.normalizedText) {
    entityMapRawText.value = result.normalizedText
    triggerToast('Text Prettified', `Formatted ${result.count} entities into clean individual lines!`)
  }
}


const togglePromptTagMode = (mode) => {
  promptTagMode.value = mode
  setTagModeToStorage(mode)
  triggerToast(
    'Prompt Format Toggled',
    mode === 'uuid' ? 'Active Output: Google Flow Entity IDs (@UUID)' : 'Active Output: Human-Readable Tokens (@{Name})'
  )
}

const copyCurrentEntityMapping = async () => {
  try {
    await navigator.clipboard.writeText(entityMapRawText.value)
    triggerToast('Mapping Copied', 'Copied Entity ID mapping text to clipboard!')
  } catch (e) {
    console.error('Copy error:', e)
  }
}

const loadFlowEntities = async () => {
  promptTagMode.value = getTagModeFromStorage()
  const local = loadEntityMapFromStorage(route.params.id)
  if (local && local.rawText) {
    entityMapRawText.value = local.rawText
    parsedEntities.value = local.entities || parseEntityMappingText(local.rawText).entities
  }

  try {
    const res = await fetch(`/api/franchises/${route.params.id}/flow-entities?cb=${Date.now()}`)
    const data = await res.json()
    if (data && typeof data.rawText === 'string') {
      entityMapRawText.value = data.rawText
      parsedEntities.value = data.entities || parseEntityMappingText(data.rawText).entities
      saveEntityMapToStorage(route.params.id, data.rawText, parsedEntities.value)
    }
  } catch (e) {
    console.warn('Failed to fetch flow entities:', e)
  }
}

const copyToken = (text) => {
  if (!text) return
  navigator.clipboard.writeText(text)
  triggerToast('Copied to Clipboard', text.length > 60 ? `${text.slice(0, 60)}...` : text)
}

const onThumbError = (e) => {
  e.target.style.display = 'none'
}

const triggerOmnibusCompile = async () => {
  if (selectedEpisodes.value.length < 2) {
    triggerToast('Selection Required', 'Please select at least 2 episodes to concatenate.')
    return
  }

  isCompileDropdownOpen.value = false
  const isCompileEpisodes = activeCompileMode.value === 'smart_compile' || activeCompileMode.value === 'fresh_compile'
  const isFreshCompile = activeCompileMode.value === 'fresh_compile'

  // Open visual modal immediately
  isOmnibusModalOpen.value = true
  isOmnibusModalMinimized.value = false
  omnibusCompileStatus.value = 'compiling'
  omnibusProgress.value = 5
  omnibusStage.value = isCompileEpisodes ? 'compiling_episodes' : 'discovery'
  omnibusMessage.value = isFreshCompile
    ? `Initiating pure fresh zero-cache compilation for ${selectedEpisodes.value.length} episodes...`
    : (isCompileEpisodes
        ? `Verifying batch previews and master compilation for ${selectedEpisodes.value.length} episodes...`
        : `Initialising master video stream audit for ${selectedEpisodes.value.length} episodes...`)
  omnibusLogs.value = [
    `[Initialise] ${isFreshCompile ? 'Pure Fresh Zero-Cache Re-render' : (isCompileEpisodes ? 'Smart Batch Verification' : 'Fast Concat')} Master Movie compilation queued.`,
    `[Franchise] ${franchise.value?.name || route.params.id}`,
    `[Episodes] ${selectedEpisodes.value.length} parts selected for concatenation: ${selectedEpisodes.value.join(', ')}`,
    isFreshCompile 
      ? `[Pipeline Mode] Zero Cache Full GPU: Purging clip cache and re-rendering all scene cuts from scratch before master concat.`
      : (isCompileEpisodes 
          ? `[Pipeline Mode] Smart-Skip: Verifying batch preview clips and re-stitching before master concat.` 
          : `[Pipeline Mode] Fast Stream-Copy: Stitching pre-compiled master 1080p videos losslessly in < 5s.`
        )
  ]
  omnibusResult.value = null
  isCompilingOmnibus.value = true

  // Start polling status
  if (omnibusPollTimer) clearInterval(omnibusPollTimer)
  omnibusPollTimer = setInterval(async () => {
    try {
      const sRes = await fetch(`/api/franchises/${route.params.id}/omnibus-status`)
      if (sRes.ok) {
        const st = await sRes.json()
        if (st) {
          if (st.status) omnibusCompileStatus.value = st.status
          if (typeof st.progress === 'number') omnibusProgress.value = st.progress
          if (st.stage) omnibusStage.value = st.stage
          if (st.message) omnibusMessage.value = st.message
          if (Array.isArray(st.log)) omnibusLogs.value = st.log
          if (st.metadata) {
            omnibusResult.value = {
              metadata: st.metadata,
              filename: st.filename,
              url: st.url
            }
          }
          if (st.status === 'completed' || st.status === 'failed') {
            clearInterval(omnibusPollTimer)
            omnibusPollTimer = null
          }
        }
      }
    } catch (_) {}
  }, 800)

  try {
    const now = new Date()
    const pad = (n) => String(n).padStart(2, '0')
    const ts = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`
    const actNum = detectedSelectedAct.value?.actNumber || null
    const actTag = actNum ? `Act${actNum}` : 'Omnibus'
    const outputFilename = `${route.params.id}_${actTag}_Master_${ts}_1080p.mp4`

    const res = await fetch(`/api/franchises/${route.params.id}/stitch-master-omnibus`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        selectedEpisodes: selectedEpisodes.value,
        masterFilePaths: selectedEpisodes.value.map(epId => `01_Franchises/${route.params.id}/${epId}/video/01_Episode_Master_1080p.mp4`),
        outputFilename,
        compileEpisodes: isCompileEpisodes,
        freshCompile: isFreshCompile,
        actNumber: actNum,
        enableSfx: omnibusEnableSfx.value,
        enableImpactMotion: omnibusEnableImpactMotion.value
      })
    })
    const data = await res.json()
    if (!res.ok || data.error) {
      throw new Error(data.error || 'Omnibus stitching failed')
    }
    omnibusCompileStatus.value = 'completed'
    omnibusProgress.value = 100
    omnibusStage.value = 'completed'
    omnibusResult.value = data
    const savedName = data.filename || (data.output ? data.output.split(/[\\/]/).pop() : 'Master Omnibus')
    triggerToast(
      isFreshCompile ? 'Fresh GPU Compilation Completed' : (isCompileEpisodes ? 'Batch Verification Completed' : 'Multi-Episode Stitching Completed'),
      `Saved to: ${savedName}`
    )
    await loadFranchise()
    await loadOmnibusFiles(savedName)
  } catch (err) {
    omnibusCompileStatus.value = 'failed'
    omnibusStage.value = 'error'
    omnibusMessage.value = err.message
    triggerToast('Compilation Error', err.message)
  } finally {
    isCompilingOmnibus.value = false
    if (omnibusPollTimer) {
      clearInterval(omnibusPollTimer)
      omnibusPollTimer = null
    }
  }
}

const deleteOmnibusFile = async (filename) => {
  if (!confirm(`Are you sure you want to delete compiled master movie "${filename}"? This action cannot be undone.`)) {
    return
  }
  try {
    const res = await fetch(`/api/franchises/${route.params.id}/omnibus-files?file=${encodeURIComponent(filename)}`, {
      method: 'DELETE'
    })
    const data = await res.json()
    if (!res.ok || data.error) {
      throw new Error(data.error || 'Failed to delete master movie')
    }
    triggerToast('Master Movie Deleted', filename)
    await loadOmnibusFiles()
  } catch (err) {
    triggerToast('Delete Error', err.message)
  }
}

// TikTok / Shorts Viral Climax Funnel Engine
const isClimaxModalOpen = ref(false)
const selectedClimaxEpisode = ref(null)
const climaxData = ref(null)
const isGeneratingShort = ref(false)
const isLoadingClimaxData = ref(false)
const copiedClimaxField = ref(null)

const defaultClimaxHooks = computed(() => {
  return [
    { title: "They mocked him as powerless until his true foundation awakened 💀", hookType: "Underdog Awakening", ctrScore: "99%" },
    { title: "Arrogant elite drew their sacred weapon on him... and instantly regretted it 😭", hookType: "Dramatic Shock", ctrScore: "98%" },
    { title: "The testing chamber measured his power... and violently shattered into pieces ⚡💀", hookType: "Measurement Overflow", ctrScore: "97%" },
    { title: "Mocked as the weakest disciple, but he was the legendary founder reincarnated 👑💀", hookType: "Founder Revelation", ctrScore: "96%" }
  ]
})

const openClimaxModal = (ep) => {
  selectedClimaxEpisode.value = ep
  isClimaxModalOpen.value = true
  loadClimaxShort(ep.id)
}

const openSeriesClimaxModal = () => {
  const ep1 = availableEpisodes.value[0]
  if (!ep1) {
    triggerToast('No Episodes Found', 'Please create or load Episode 1 first.')
    return
  }
  openClimaxModal(ep1)
}

const closeClimaxModal = () => {
  isClimaxModalOpen.value = false
  climaxData.value = null
}

const loadClimaxShort = async (epId) => {
  if (!epId || !route.params.id) return
  isLoadingClimaxData.value = true
  try {
    const res = await fetch(`/api/episodes/${route.params.id}/${epId}/climax-short`)
    if (res.ok) {
      const data = await res.json()
      climaxData.value = data
    } else {
      climaxData.value = null
    }
  } catch (err) {
    console.error('Failed to load climax short:', err)
    climaxData.value = null
  } finally {
    isLoadingClimaxData.value = false
  }
}

const generateClimaxShort = async (epId) => {
  if (!epId || !route.params.id) return
  isGeneratingShort.value = true
  try {
    const res = await fetch(`/api/episodes/${route.params.id}/${epId}/generate-climax-short`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    })
    const data = await res.json()
    if (!res.ok || data.error) {
      throw new Error(data.error || 'Failed to generate climax short')
    }
    climaxData.value = data
    triggerToast('Viral Short Generated', 'TikTok & Shorts climax hook compiled successfully!')
  } catch (err) {
    console.error('Generation error:', err)
    triggerToast('Compilation Error', err.message)
  } finally {
    isGeneratingShort.value = false
  }
}

const copyClimaxText = (field, text) => {
  if (!text) return
  navigator.clipboard.writeText(text)
  copiedClimaxField.value = field
  triggerToast('Copied to Clipboard', text.length > 60 ? `${text.slice(0, 60)}...` : text)
  setTimeout(() => {
    if (copiedClimaxField.value === field) {
      copiedClimaxField.value = null
    }
  }, 2000)
}

onMounted(() => {
  loadFranchise()
  loadModels()
  loadOmnibusFiles()
  loadFlowEntities()
  window.addEventListener('click', () => {
    activeDropdownCard.value = null
  })
})
</script>
