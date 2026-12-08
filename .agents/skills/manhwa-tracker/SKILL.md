---
name: manhwa-tracker
description: Franchise production queue, last compiled/published omnibus timestamp & runtime telemetry, next-episode priority recommender, and brainstorm notes tracker. Trigger with /tracker or /status.
---

# 📊 Manhwa Studio Production & Release Tracker (`manhwa-tracker`)

> **Trigger Commands:** `/tracker`, `/status`, or whenever the operator asks *"which series should we work on next?"*, *"what was the last episode we compiled?"*, or *"show me the franchise tracker"*.

## 1. Execution SOP (Zero-Guessing Deterministic CLI)

1. **Always Run the Deterministic CLI Scanner First (<3s):**
   Execute the tracker script to scan `01_Franchises/`, count `IMG_XXX.jpg` scene plates, probe `omnibus/*.mp4` timestamps and `ffprobe` durations, and regenerate `01_Franchises/STUDIO_TRACKER.md`:
   ```powershell
   node studio/scripts/tracker.js
   ```
2. **Lifecycle Filtering Rules:**
   - **Series 01 (*The Singularity Protocol*) & Series 02 (*The Omniscient Dungeon Sovereign*):** Permanently marked `DROPPED` (excluded from active work queue).
   - **Series 03 (*Transmigrated Game Architect*):** Permanently marked `COMPLETED` (`EP01–EP05`).
   - **Active Slate (`Series 04`, `Series 05`, `Series 06`, `Series 07+`):** Automatically sorted in descending order by **Days Since Last Upload/Compile**, surfacing the most overdue series at `#1`.
3. **Persisting New Brainstorm / Pivot Notes:**
   Whenever the operator brainstorms a new story pivot or episode note for any franchise, update the `SERIES_META` notes dictionary inside [tracker.js](file:///c:/Users/MIchaelangelo/Documents/antigravity/quirky-chandrasekhar/studio/scripts/tracker.js) and re-run `node studio/scripts/tracker.js` so [STUDIO_TRACKER.md](file:///C:/Users/MIchaelangelo/Documents/My%20Brand/02_Ventures%20&%20Digital%20Products/Manhwa%20Recap%20Studio/01_Franchises/STUDIO_TRACKER.md) stays 100% synced.

## 2. Chat Report Format (Mandatory)

Always render the Active Production Priority Queue in chat using the exact 9-column Markdown table emitted by `node studio/scripts/tracker.js`:
`Priority | Series | Format | Completed on Disk | Total Scenes | Latest Omnibus Runtime | Last Compiled / Published | Time Since Upload | Next Up`
Include the header line `🔥 Live Output from \`node studio/scripts/tracker.js\`:` above the table and link [STUDIO_TRACKER.md](file:///C:/Users/MIchaelangelo/Documents/My%20Brand/02_Ventures%20&%20Digital%20Products/Manhwa%20Recap%20Studio/01_Franchises/STUDIO_TRACKER.md).
