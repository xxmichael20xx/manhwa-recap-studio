# Graph Report - studio  (2026-11-22)

## Corpus Check
- 150 files · ~284,476 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: .bat 1, .css 1)

## Summary
- 1729 nodes · 2734 edges · 105 communities (83 shown, 22 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1151af5b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- VideoStudioView.vue
- PromptMatrixView.vue
- SeriesDetailView.vue
- fast-compile.mjs
- audit-script.js
- BatchCanvasPlayer.vue
- compile-matrix.js
- audit-matrix.js
- ttsService.js
- generate-calibrated-series06-matrix.js
- init-world-state.js
- lock-launch.js
- VideoService
- puppeteer-core
- audit-vault.js
- assemble_ep02.mjs
- ref_path
- ref_fs
- assemble_ep03.mjs
- extract-zones.js
- package.json
- audit-policy.js
- PromptDnaCompiler
- ScriptEditorView.vue
- imageService.js
- triggerToast
- inspect-scene.js
- find-scene.js
- generate-audit-digest.js
- sanitize-matrix.js
- GlobalActivityModal.vue
- entityMapper.js
- triggerToast
- Session State & Master Handover: Manhwa Recap Studio
- scripts
- vue
- align_scenes.mjs
- assemble_saga.mjs
- ingest_google_flow.js
- server/index.js
- App.vue
- ep03_data/common.mjs
- run-ep-pipeline.js
- buildSceneXmlNode
- devDependencies
- test-mutations.js
- ImageService
- export-fix-batch.js
- FileService
- getBatchCode
- videoService.js
- antiSlopValidator.js
- audit_alignment.mjs
- generate_266_deck.js
- franchiseStyleHelper.js
- ref_url
- render_dual_release_thumbs.mjs
- render_omnibus_thumbs.mjs
- OmnibusProgressModal.vue
- loadPipelineStatus
- sharp
- render_ep03_thumbs.mjs
- ActivityLogService
- StageProgressModal.vue
- VoiceoverStudioView.vue
- ref_child_process
- transformTokens
- build_batches_6_to_10.mjs
- generate_watermark_variants.mjs
- getBatchCode
- generate_1hour_saga.mjs
- generate_motion_preview.mjs
- generate_placement_previews.mjs
- generate_series03_prompt_matrix.mjs
- print_samples.mjs
- loadOmnibusFiles
- audit_saga.mjs
- MotionEngine
- Sidebar.vue
- reattach_batch_a.js
- packagingService.js
- capture_directive_modal.mjs
- capture_dynamic_badge_thumbs.mjs
- capture_launchpad.mjs
- capture_matrix_9checks.mjs
- capture_omnibus_thumbs.mjs
- capture_stage3.mjs
- capture_stage3_modes.mjs
- capture_stage4_titles.mjs
- capture_unified_titles.mjs
- capture_vault_views.mjs
- cleanup_images.js
- compilePromptDna
- handleKeydown
- loadClimaxShort
- getBatchVaultReferences
- update_dna_matrix.mjs
- loadEpisode
- downloadDynamicThumbnail
- test_alias.mjs
- getBatchNumFormatted
- closeFlowSyncModal

## God Nodes (most connected - your core abstractions)
1. `puppeteer-core` - 34 edges
2. `VideoService` - 33 edges
3. `PackagingService` - 30 edges
4. `PromptDnaCompiler` - 25 edges
5. `triggerToast()` - 24 edges
6. `triggerToast()` - 22 edges
7. `TtsService` - 20 edges
8. `scripts` - 17 edges
9. `vue` - 17 edges
10. `ImageService` - 17 edges

## Surprising Connections (you probably didn't know these)
- `extractSceneBlock()` --calls--> `scrubFlowPrompt()`  [EXTRACTED]
  scripts/export-fix-batch.js → src/utils/flowSafetyHelper.js
- `copyMasterDna()` --calls--> `getFranchiseDefaultVaultDna()`  [EXTRACTED]
  src/App.vue → src/utils/franchiseStyleHelper.js
- `getDisplayPrompt()` --calls--> `transformTokens()`  [EXTRACTED]
  src/views/PromptMatrixView.vue → src/utils/entityMapper.js
- `buildSceneXmlNode()` --calls--> `scrubFlowPrompt()`  [EXTRACTED]
  src/utils/entityMapper.js → src/utils/flowSafetyHelper.js
- `buildSceneXmlNode()` --calls--> `compilePromptDna()`  [EXTRACTED]
  src/utils/entityMapper.js → src/utils/promptDnaCompiler.js

## Import Cycles
- None detected.

## Communities (105 total, 22 thin omitted)

### Community 0 - "VideoStudioView.vue"
Cohesion: 0.02
Nodes (88): activeAlignmentBatchTab, activeBadgeClass, activeBadgeLabel, activeCopiedFailedTag, activePreviewTrack, activeScopedBatchIndex, activeStage, activeVideoMeta (+80 more)

### Community 1 - "PromptMatrixView.vue"
Cohesion: 0.02
Nodes (62): activeCopiedKey, activeDirectiveFormat, activeLightboxScene, activePreviewItems, batchCompilingIndex, completedBatchesCount, copiedChunksState, copiedDirective (+54 more)

### Community 2 - "SeriesDetailView.vue"
Cohesion: 0.03
Nodes (64): activeCompileMode, activeDropdownCard, activeTab, activeThumbnailBadge, availableEpisodes, climaxData, compiledEpisodes, compiledReleases (+56 more)

### Community 3 - "fast-compile.mjs"
Cohesion: 0.07
Nodes (17): buildBatchSrt(), ClipWorkerPool, computeWatermarkLayout(), CPU_MUX_ENCODER, createPromptHelper(), __dirname, __filename, franchisesDir (+9 more)

### Community 4 - "audit-script.js"
Cohesion: 0.04
Nodes (42): allChars, allZonesList, args, atMatches, batchHeaders, boundaryDesyncs, clauses, creatureNames (+34 more)

### Community 5 - "BatchCanvasPlayer.vue"
Cohesion: 0.07
Nodes (40): activeCut, audioRef, audioUrl, batchCuts, batchDuration, batchEndTime, batchStartTime, bgCanvasMap (+32 more)

### Community 6 - "compile-matrix.js"
Cohesion: 0.06
Nodes (34): args, audioTelemetry, auditReport, compiledSceneNodes, currentBatchLenses, __dirname, entities, epDir (+26 more)

### Community 7 - "audit-matrix.js"
Cohesion: 0.06
Nodes (33): args, audioTelemetry, c01Fails, c02Fails, c03Fails, c04Fails, c05Fails, c06Fails (+25 more)

### Community 8 - "ttsService.js"
Cohesion: 0.09
Nodes (21): generateAudioAndTelemetry(), run(), args, __dirname, __filename, force, positionalArgs, audioDir (+13 more)

### Community 9 - "generate-calibrated-series06-matrix.js"
Cohesion: 0.06
Nodes (26): BATCH_TITLES, __dirname, entitiesPath, epDir, EXPLICIT_SCENE_SPECS, __filename, franchiseDir, franchiseJsonPath (+18 more)

### Community 10 - "init-world-state.js"
Cohesion: 0.06
Nodes (31): activeCharacters, activeProps, activeZones, args, __dirname, entities, epDir, __filename (+23 more)

### Community 11 - "lock-launch.js"
Cohesion: 0.06
Nodes (25): __dirname, __filename, rootDir, server, args, bibleDir, conceptAFile, currentBible (+17 more)

### Community 13 - "puppeteer-core"
Cohesion: 0.07
Nodes (4): puppeteer-core, browserExe, edgePaths, __dirname

### Community 14 - "audit-vault.js"
Cohesion: 0.07
Nodes (25): args, autoFix, biblePath, charFilesDir, charsPath, CONTRADICTION_PAIRS, cvById, __dirname (+17 more)

### Community 15 - "assemble_ep02.mjs"
Cohesion: 0.17
Nodes (19): allBatches, auditReport, __dirname, __filename, projectRoot, targetDir, batch01, batch02 (+11 more)

### Community 16 - "ref_path"
Cohesion: 0.07
Nodes (10): files, mapping, batches, content, copyFns, entitiesJson, entitiesPath, errors (+2 more)

### Community 17 - "ref_fs"
Cohesion: 0.08
Nodes (12): md, report, md, missing, btnStart, content, content, returnIdx (+4 more)

### Community 18 - "assemble_ep03.mjs"
Cohesion: 0.10
Nodes (22): allBatchArrays, allBatches, CHARACTER_PHYSICAL_DNA, characters, __dirname, __filename, flowEntities, items (+14 more)

### Community 19 - "extract-zones.js"
Cohesion: 0.08
Nodes (23): args, auditResult, __dirname, epDir, __filename, franchise, franchiseDir, headerDesyncs (+15 more)

### Community 20 - "package.json"
Cohesion: 0.11
Nodes (22): author, dependencies, adm-zip@^0.6.1, cors@^2.8.5, dotenv@^16.4.7, express@^4.21.2, lucide-vue-next@^0.475.0, msedge-tts@^2.1.0 (+14 more)

### Community 21 - "audit-policy.js"
Cohesion: 0.09
Nodes (21): args, AUDIT_RULES, basePolicy, charsPath, __dirname, enginePolicyPath, entitiesPath, epPath (+13 more)

### Community 22 - "PromptDnaCompiler"
Cohesion: 0.18
Nodes (6): resolveSceneLighting(), resolveZoneCanon(), sanitizeZoneCanon(), runAudit(), handlePromptMatrixAudit(), PromptDnaCompiler

### Community 23 - "ScriptEditorView.vue"
Cohesion: 0.11
Nodes (19): audit, closeHistoryDrawer(), confirmRestoreTarget, createManualSnapshot(), creatingSnapshot, historyList, historyLoading, historyOpen (+11 more)

### Community 24 - "imageService.js"
Cohesion: 0.11
Nodes (10): saveUploadedImage(), __dirname, __filename, franchisesDir, projectRoot, require, __dirname, execAsync (+2 more)

### Community 25 - "triggerToast"
Cohesion: 0.15
Nodes (22): copyAllBatchTokens(), copyCurrentEntityMapping(), copyModelName(), copyModelToken(), deleteSelectedVideoFile(), downloadModelPlate(), fetchWithRetry(), getFilesFromDataTransfer() (+14 more)

### Community 26 - "inspect-scene.js"
Cohesion: 0.10
Nodes (17): args, attrMatch, charRefsList, diagnostics, __dirname, epPath, estimatedTokens, __filename (+9 more)

### Community 27 - "find-scene.js"
Cohesion: 0.13
Nodes (17): args, batchIdx, __dirname, epDir, __filename, filteredArgs, isJson, matches (+9 more)

### Community 28 - "generate-audit-digest.js"
Cohesion: 0.11
Nodes (17): args, batchIdx, __dirname, epDir, __filename, headers, ledgerPath, lifecycleAlerts (+9 more)

### Community 29 - "sanitize-matrix.js"
Cohesion: 0.11
Nodes (18): args, content, __dirname, epPath, __filename, fixCounts, franchiseDir, isDryRun (+10 more)

### Community 30 - "GlobalActivityModal.vue"
Cohesion: 0.12
Nodes (12): clearAllLogs(), expandedLogIds, fetchLogs(), filteredLogs, isAutoPoll, loading, logs, props (+4 more)

### Community 31 - "entityMapper.js"
Cohesion: 0.19
Nodes (16): COMMON_STOP_WORDS, ENTITY_STORAGE_KEY_PREFIX, getTagModeFromStorage(), loadEntityMapFromStorage(), normalizeEntityMappingText(), parseEntityMappingText(), saveEntityMapToStorage(), TAG_MODE_STORAGE_KEY (+8 more)

### Community 32 - "triggerToast"
Cohesion: 0.14
Nodes (18): getFranchiseDefaultVaultDna(), copyVaultDna(), copyClimaxText(), copyCurrentEntityMapping(), copyToken(), copyVaultDna(), copyVaultName(), copyVaultPrompt() (+10 more)

### Community 33 - "Session State & Master Handover: Manhwa Recap Studio"
Cohesion: 0.12
Nodes (16): 1. Executive Summary & Project Context, 2. The Core Problem Statement & User Pain Points, 3. Chronology of Everything Attempted & Forensic Root Causes, 4. Current State of the Codebase & Modified Files, 5. Architectural Agreement & Operator Decision, 6. Immediate Next Actions / Resumption Blueprint, 🏛️ Application & Ecosystem Identity, 🔴 Attempt 1: Browser CDP Remote Debugging Attachment (Port 9222) (+8 more)

### Community 34 - "scripts"
Cohesion: 0.12
Nodes (17): scripts, audit:matrix, audit:policy, audit:script, audit:vault, build, dev, dev:all (+9 more)

### Community 35 - "vue"
Cohesion: 0.15
Nodes (10): lucide-vue-next, vue, app, router, routes, franchises, loading, currentDoc (+2 more)

### Community 36 - "align_scenes.mjs"
Cohesion: 0.14
Nodes (15): anchors, __dirname, epDir, extractedBeats, normalize(), normalizedCues, projectRoot, sceneBlocks (+7 more)

### Community 37 - "assemble_saga.mjs"
Cohesion: 0.24
Nodes (11): allScenes, __dirname, __filename, matrixFile, scriptFile, batch01_03, batch04_06, batch07_09 (+3 more)

### Community 38 - "ingest_google_flow.js"
Cohesion: 0.12
Nodes (14): assignedFiles, assignedScenes, candidateScenes, epDir, finalMapping, imagesDir, inputFiles, matrixContent (+6 more)

### Community 39 - "server/index.js"
Cohesion: 0.15
Nodes (12): app, bgmDir, buildModelGenerationPrompt(), __dirname, extractPlateSequence(), __filename, formatAppearance(), handleOmnibusDelete() (+4 more)

### Community 40 - "App.vue"
Cohesion: 0.14
Nodes (12): vue-router@^4.6.4, vue-router, copyMasterDna(), isActivityModalOpen, isDark, isMobileSidebarOpen, route, props (+4 more)

### Community 41 - "ep03_data/common.mjs"
Cohesion: 0.32
Nodes (9): batch01, batch02, batch03, batch04, batch05, ATTIRE, DNA, SPATIAL (+1 more)

### Community 42 - "run-ep-pipeline.js"
Cohesion: 0.13
Nodes (13): args, __dirname, doCompile, doHealHeaders, __filename, finalLinterStep, jsonOnly, matrixArgs (+5 more)

### Community 43 - "buildSceneXmlNode"
Cohesion: 0.34
Nodes (15): buildSceneXmlNode(), copyAllMaster(), copyBatchFullXml(), copyChunk(), copyDirective(), copyMissingPrompts(), copyNextBatchChunk(), copySelectedPrompts() (+7 more)

### Community 44 - "devDependencies"
Cohesion: 0.15
Nodes (12): devDependencies, autoprefixer@^10.4.20, postcss@^8.5.3, puppeteer-core@^25.12.0, tailwindcss@^3.4.17, vite@^6.2.0, @vitejs/plugin-vue@^5.2.1, autoprefixer (+4 more)

### Community 45 - "test-mutations.js"
Cohesion: 0.14
Nodes (9): baseEntities, baseFranchise, baseLedger, baseScenesJson, baseScript, baseZones, cleanReport, compiledClean (+1 more)

### Community 47 - "export-fix-batch.js"
Cohesion: 0.24
Nodes (12): buildFlowDirectiveHeader(), __dirname, extractSceneBlock(), __filename, formatFlowSceneXml(), main(), parseTargetSceneIds(), resolveEpisodeDir() (+4 more)

### Community 49 - "getBatchCode"
Cohesion: 0.22
Nodes (14): autoCompileAllBatches(), availableBatches, batchedScenes, compileBatchDirect(), compileGroupedBatchesAction(), compileVideo(), getBatchCode(), getBatchLetter() (+6 more)

### Community 50 - "videoService.js"
Cohesion: 0.15
Nodes (9): __dirname, __filename, logFilePath, projectRoot, tmpDir, __dirname, __filename, franchisesDir (+1 more)

### Community 51 - "antiSlopValidator.js"
Cohesion: 0.17
Nodes (7): AntiSlopValidator, UNIVERSAL_LEXICONS, __dirname, engineDir, __filename, franchisesDir, projectRoot

### Community 52 - "audit_alignment.mjs"
Cohesion: 0.17
Nodes (11): __dirname, epDir, __filename, franchiseDir, policyKeywords, projectRoot, promptContent, promptScenes (+3 more)

### Community 53 - "generate_266_deck.js"
Cohesion: 0.17
Nodes (10): batchLetters, beats, blocks, cues, epDir, matrixPath, rawBeats, scriptPath (+2 more)

### Community 54 - "franchiseStyleHelper.js"
Cohesion: 0.18
Nodes (9): bibleDirectivesCache, getFranchiseArtStyleDirective(), loadFranchiseBibleDirectives(), activeFlowIntelligence, analyzeFlowContext(), copyMasterAgentInstructions(), formatEntityWithId(), getFlowMasterInstructions() (+1 more)

### Community 55 - "ref_url"
Cohesion: 0.22
Nodes (8): batchNames, __dirname, __filename, projectRoot, scriptScenes, targetDir, __dirname, __filename

### Community 56 - "render_dual_release_thumbs.mjs"
Cohesion: 0.20
Nodes (10): __dirname, ep01ThumbDir, __filename, franchiseDir, generateYellowBadgeSvg(), omnibusDir, projectRoot, rawFiles (+2 more)

### Community 57 - "render_omnibus_thumbs.mjs"
Cohesion: 0.20
Nodes (10): __dirname, ep01ThumbDir, __filename, franchiseDir, generateYellowBingeSvg(), omnibusDir, projectRoot, rawFiles (+2 more)

### Community 58 - "OmnibusProgressModal.vue"
Cohesion: 0.20
Nodes (10): activeStage, completedFilename, completedMetadata, copiedChapters, copyChapters(), downloadUrl, emit, logContainer (+2 more)

### Community 59 - "loadPipelineStatus"
Cohesion: 0.35
Nodes (11): clearBatchImagesDirect(), generateStoryboards(), generateVoiceoverAndSubtitles(), loadEpisodeData(), loadPipelineStatus(), loadScenes(), loadSubtitles(), runVisualAlignmentValidation() (+3 more)

### Community 60 - "sharp"
Cohesion: 0.20
Nodes (7): sharp@^0.35.4, sharp, __dirname, __filename, inputPath, outputPath, projectRoot

### Community 61 - "render_ep03_thumbs.mjs"
Cohesion: 0.22
Nodes (9): __dirname, ep01ThumbDir, ep03ThumbDir, __filename, franchiseDir, generateYellowBadgeSvg(), projectRoot, renderThumbnails() (+1 more)

### Community 63 - "StageProgressModal.vue"
Cohesion: 0.20
Nodes (6): copiedCli, currentStageIcon, currentStageNumber, currentStageTitle, logContainer, props

### Community 64 - "VoiceoverStudioView.vue"
Cohesion: 0.24
Nodes (8): audioList, durations, formatTime(), handleMetadata(), loadEpisodeAudio(), rendering, route, selectedVoice

### Community 65 - "ref_child_process"
Cohesion: 0.22
Nodes (6): bgmDir, __dirname, __filename, manifest, projectRoot, tracks

### Community 66 - "transformTokens"
Cohesion: 0.28
Nodes (9): transformTokens(), getDisplayPrompt(), batchLetterToNumber(), copyFailedXmlPrompts(), copySingleRawPrompt(), copySingleScenePrompt(), getBatchNumFormatted(), getCollectionName() (+1 more)

### Community 67 - "build_batches_6_to_10.mjs"
Cohesion: 0.25
Nodes (7): b06Scenes, b07Scenes, b08Scenes, b09Scenes, b10Scenes, __dirname, __filename

### Community 68 - "generate_watermark_variants.mjs"
Cohesion: 0.32
Nodes (7): createGridComparison(), __dirname, __filename, logoPath, projectRoot, renderWatermarkVariant(), run()

### Community 69 - "getBatchCode"
Cohesion: 0.29
Nodes (8): compileBatchPreview(), dynamicBatches, extractTokensFromText(), getBatchCode(), getBatchVaultReferences(), getSceneBatchName(), getSceneVaultReferences(), resolveVaultModel()

### Community 70 - "generate_1hour_saga.mjs"
Cohesion: 0.29
Nodes (6): epDir, matrixPath, projectRoot, scriptPath, UUIDS, ZONES

### Community 71 - "generate_motion_preview.mjs"
Cohesion: 0.29
Nodes (5): __dirname, __filename, logoPath, projectRoot, renderMotionPreview()

### Community 72 - "generate_placement_previews.mjs"
Cohesion: 0.29
Nodes (5): __dirname, __filename, generatePlacements(), logoPath, projectRoot

### Community 73 - "generate_series03_prompt_matrix.mjs"
Cohesion: 0.29
Nodes (5): finalMd, matrixPath, scenes, UUIDS, ZONES

### Community 74 - "print_samples.mjs"
Cohesion: 0.24
Nodes (6): checkTags, entitiesJson, md, setTagModeToStorage(), togglePromptTagMode(), togglePromptTagMode()

### Community 75 - "loadOmnibusFiles"
Cohesion: 0.33
Nodes (7): deleteOmnibusFile(), loadCompiledReleases(), loadFranchise(), loadOmnibusFiles(), loadPackagingData(), onCompiledThumbFileSelected(), triggerOmnibusCompile()

### Community 76 - "audit_saga.mjs"
Cohesion: 0.33
Nodes (5): flow, knownNames, matrix, script, uniqueTokens

### Community 78 - "Sidebar.vue"
Cohesion: 0.33
Nodes (3): isCollapsed, navItems, route

### Community 79 - "reattach_batch_a.js"
Cohesion: 0.40
Nodes (4): files, finalFiles, mappingDefs, old

### Community 80 - "packagingService.js"
Cohesion: 0.40
Nodes (4): __dirname, __filename, franchisesDir, projectRoot

### Community 91 - "cleanup_images.js"
Cohesion: 0.50
Nodes (3): auditData, backupDir, rawJson

### Community 92 - "compilePromptDna"
Cohesion: 0.83
Nodes (3): compilePromptDna(), extractCharacterDna(), isPhysicalDnaPresent()

### Community 93 - "handleKeydown"
Cohesion: 0.50
Nodes (4): closeLightbox(), handleKeydown(), nextLightboxScene(), prevLightboxScene()

### Community 94 - "loadClimaxShort"
Cohesion: 0.50
Nodes (4): loadClimaxShort(), openClimaxModal(), openSeriesClimaxModal(), selectTikTokSubTab()

### Community 95 - "getBatchVaultReferences"
Cohesion: 0.67
Nodes (4): extractTokensFromText(), getBatchVaultReferences(), getSceneReferences(), resolveVaultModel()

### Community 97 - "loadEpisode"
Cohesion: 0.67
Nodes (3): handlePromptPlateDrop(), loadEpisode(), parseMarkdownPrompts()

### Community 98 - "downloadDynamicThumbnail"
Cohesion: 0.67
Nodes (3): downloadDynamicThumbnail(), generateYellowBadgeSvgMarkup(), selectBadgeAndDownload()

## Knowledge Gaps
- **22 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `transformTokens()` connect `transformTokens` to `VideoStudioView.vue`, `PromptMatrixView.vue`, `print_samples.mjs`, `buildSceneXmlNode`, `ref_path`, `entityMapper.js`?**
  _High betweenness centrality (0.076) - this node is a cross-community bridge._
- **Should `VideoStudioView.vue` be split into smaller, more focused modules?**
  _Cohesion score 0.017699115044247787 - nodes in this community are weakly interconnected._
- **Why does `vue` connect `vue` to `VideoStudioView.vue`, `PromptMatrixView.vue`, `SeriesDetailView.vue`, `VoiceoverStudioView.vue`, `BatchCanvasPlayer.vue`, `App.vue`, `Sidebar.vue`, `package.json`, `ScriptEditorView.vue`, `OmnibusProgressModal.vue`, `GlobalActivityModal.vue`, `StageProgressModal.vue`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._
- **Should `PromptMatrixView.vue` be split into smaller, more focused modules?**
  _Cohesion score 0.023255813953488372 - nodes in this community are weakly interconnected._
- **Why does `lucide-vue-next` connect `vue` to `VideoStudioView.vue`, `PromptMatrixView.vue`, `SeriesDetailView.vue`, `VoiceoverStudioView.vue`, `BatchCanvasPlayer.vue`, `App.vue`, `Sidebar.vue`, `package.json`, `ScriptEditorView.vue`, `OmnibusProgressModal.vue`, `GlobalActivityModal.vue`, `StageProgressModal.vue`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `SeriesDetailView.vue` be split into smaller, more focused modules?**
  _Cohesion score 0.02702702702702703 - nodes in this community are weakly interconnected._
- **Should `fast-compile.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.07402597402597402 - nodes in this community are weakly interconnected._