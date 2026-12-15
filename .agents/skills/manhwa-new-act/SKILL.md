---
name: manhwa-new-act
description: Full multi-episode Act production orchestrator (>= 120m / 5-6 eps per Act). Combines Act-wide Stage 1 Vault registration (<= 9 plate cap, Day-0 Series_Bible parity via --allow-pending-plates), continuous chained Script + Master-Bible Critic + Scaffold + TTS drafting, plate-decoupled Medium Matrix + Visual Critic execution, and Act Omnibus compile/launch handoff. Trigger with /new-act.
---

# 🎬 Manhwa Full-Act Production Orchestrator (`/new-act`)

Use `/new-act` for existing franchises executing a multi-episode Act (`EP02+` or Act 2+, `5–6` episodes targeting `>= 120m` / `2h+` compiled runtime). Use `/new-ep` for brand-new `EP01` pilots or single-episode repairs.

## 1. Phase 0 — Act Grounding & Scope Gate (`ask_question`)
1. Read `Series_Bible.md` (`ACT_NOVELTY_LEDGER` + `STUDIO_BIBLE_DIRECTIVES`), `franchise.json`, `rpg_state_ledger.json`, and existing episode folders on disk.
2. If target franchise, Act number, episode count (`5–6` eps targeting `>= 120m`), or execution mode is missing, call `ask_question` ONCE with clickable buttons:
   - `(Recommended) Full-Act Autonomous Mode` — Run all Act scripts + Critics + TTS (`High`) AND continue straight into plate-decoupled Matrices + `/visual-critic` (`Medium` subagents) with zero mid-Act stops.
   - `Scripts + Critics + TTS Only (High -> Medium Handoff)` — Complete all Act scripts, Critics, scaffolds, TTS, combined Stage 1 deck, and 1-click `Medium` starter prompts, then `/save-state`.
   - `2-Episode Interactive Pairs` — Run 2 episodes at a time with `/save-state` between pairs.

## 2. Phase 1 — Combined Act Stage 1 Vault Lock (`<= 9` Plates Cap, Zero Plate Halts)
1. Enforce the **Act Stage 1 Plate Budget Cap (`<= 9` total new plates across the entire Act: `<= 3` chars/bosses, `<= 2` items, `<= 4` zones)** — carry 1–2 antagonists across multiple episodes, favor unarmed/spell bosses, and reuse vaulted zones with rotated angles.
2. Register ALL new Act entities up front in:
   - `vault/entities.json` & `vault/zones.json` (`"hasPlate": false`, canonical DNA + `scene_anchor` / `compact_anchor`)
   - `character_vault/characters.json`, `character_vault/items.json`, `character_vault/flow_entities.json`
   - `rpg_state_ledger.json` (monotonic `start_state` / `end_state` per episode if `rpg_mechanics: true`)
   - **`Series_Bible.md` Section 6 (`@{Entity Name}` tokens registered immediately — never deferred)**
3. Pass deterministic Day-0 verification (Exit Code `0`):
   - `node studio/scripts/audit-vault.js <franchiseId> --allow-pending-plates`
   - `node studio/scripts/print-draft-rules.js <franchiseId> --write`
4. Export ONE combined Act Wave-of-6 Google Flow deck to `C:\Users\MIchaelangelo\Downloads\<Series>_Act<N>_Stage1_Vault_Plates.md` (zero `image-generator` calls). **Do NOT halt for `.jpg` plates** — continue immediately to Phase 2.

## 3. Phase 2 — Continuous Act Script, Master-Bible Critic, Scaffold & TTS Chain (`High`)
Auto-chain every remaining episode in the Act (`EP_first -> ... -> EP_last`) without pausing between episodes:
1. **Outline & Boundary Contract:** Draft 5-beat outline + 3-chunk boundary state contract targeting `>= 120 / N` mins per episode (`storyteller_velocity`: `11–16w/scene`, max `18w`, `240–288` scenes; `classic_runic`: `38–40w/scene`, `120` scenes).
2. **3 Parallel `High` Script Chunks:** Draft 3 chunks in parallel against `00_Draft_Rules_Card.md` and `Series_Bible.md`, merge deterministically into `01_Episode_Script.md` + `state_events.jsonl`.
3. **Dual Gate (CLI + Ruthless Master-Bible Critic):**
   - Pass `node studio/scripts/audit-script.js <franchiseId> <episodeId> --json` (`clean: true`, Exit Code `0`).
   - Pass `manhwa-critic` (`/critic`) audited directly against `Series_Bible.md` & `rpg_state_ledger.json` (`PASS`, `0` canon/math/cooldown drift; diff-patch any `FAIL` and re-verify).
4. **State, Scaffolds & Off-Critical-Path TTS:** Run `init-world-state.js --force`, `batch-matrix.js scaffold`, and `generate-tts.js` (`--scene-pause 350` for `storyteller_velocity`), then update `Series_Bible.md` `ACT_NOVELTY_LEDGER` before immediately chaining `EP_N+1`.
5. Verify summed Act `.srt` / `audio_telemetry.json` runtime is **`>= 120m` (`2h+`)**.

## 4. Phase 3 — Plate-Decoupled Matrix, Visual Critic & Diagnostic Gate (`Medium`)
- **Zero `.jpg` Plate Block:** Never block Matrix drafting, compilation, `/visual-critic`, or `--diagnostic` export on `"hasPlate": false`. Stage 1 `.jpg` plates are required ONLY before pasting waves into Google Flow (once attached, `node studio/scripts/audit-vault.js <franchiseId> --fix` auto-flips `"hasPlate": true` and mirrors copies across `character_vault/` & `00_Characters/` in `< 1s`; any later visual DNA tweak re-compiles deterministically in `< 3s` via `run-ep-pipeline.js --compile`).
- **Execution Path:**
  - **Autonomous Full-Act Mode:** Spawn parallel `Medium` batch authors (`patch_B01..B_last.json`, `flash_lite` BANNED) -> `batch-matrix.js validate` -> `run-ep-pipeline.js --compile` (`100/100`) -> `generate-audit-digest.js` -> `/visual-critic` (`PASS`) -> `export-fix-batch.js --diagnostic` (`30` plates max, Wave-of-6) for each episode in the Act.
  - **High -> Medium Handoff Mode:** Write ONE `UserFacing: true` Act Premise, Telemetry & Starter-Prompt Artifact (including exact measured runtimes, pending Stage 1 deck link, and 1-click `Medium` starter prompt per episode) and auto-trigger `/save-state` (which auto-renames the conversation).

## 5. Phase 4 — Serial Google Flow, Act Omnibus Compile & Launch
1. **Stage 1 Plates Lock (Before Flow Only):** Once the operator drops the `<= 9` `.jpg` plates on disk, run `node studio/scripts/audit-vault.js <franchiseId> --fix` (Exit Code `0`).
2. **Serial Episode Flow (With Forward Vision Propagation):** Generate plates 1 episode at a time (`Diagnostic Wave-of-6` -> unified `3x4` `/vision-audit` [fixes `EP_N` + locks `Series_Bible.md` + ripple-hardens unrendered `EP_N+1..EP_last` matrices] -> remaining waves -> full `/vision-audit` -> optional `<= 24` Play-Once Veo I2V clips).
3. **Act Release (`>= 120m`):** Compile per-episode masters + lossless Act omnibus via `manhwa-compiler`, verify 2–4 FFmpeg proof frames, generate thumbnail (`/thumb`), and lock metadata via `node studio/scripts/lock-launch.js <franchiseId>` (`<Hook Title> (Part X)` / `(Complete)`).
