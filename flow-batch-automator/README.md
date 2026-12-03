# Flow Batch Automator (Manifest V3)

A modular, zero-minification ES6 Chrome/Edge extension that automates batch local reference-plate uploads (with SHA-256 deduplication) and batch prompt queueing (with `@Alias` asset-chip binding, trusted `chrome.debugger` clicks, and auto-downloads) on Google Flow (`https://flow.google/*` and `https://flow.google.com/*`).

## Folder Structure

```text
flow-batch-automator/
├── manifest.json                 # Manifest V3 config (sidePanel, debugger, offscreen, scripting, downloads)
├── assets/
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   └── icon128.png
├── background/
│   └── service-worker.js         # Persistent queue runner, MAIN-world upload interceptor, debugger clicks, downloads
├── content/
│   ├── loader.js                 # MV3 classic bootstrapper loading content/index.js as ES6 module
│   ├── index.js                  # Content script message router
│   ├── dom-helpers.js            # Flow DOM utilities, overlay dismissal, .cdk-overlay-container veil
│   ├── upload-engine.js          # Asset Picker automation, DataTransfer file injection, CDN URL polling
│   └── prompt-runner.js          # Settings sync, chip binding, ProseMirror paste, generation polling
├── offscreen/
│   ├── offscreen.html
│   └── offscreen.js              # Temporary Blob URL helper for chrome.downloads
├── shared/
│   ├── constants.js              # Storage keys, message types, file limits, defaults
│   ├── selectors.js              # Centralized Google Flow Angular Material selectors & regex parsers
│   ├── upload-store.js           # SHA-256 hashing, alias sanitization, per-project placement cache
│   └── file-blob-db.js           # IndexedDB local binary cache (keeps 20 MB files out of storage.local)
├── sidepanel/
│   ├── index.html                # Side panel UI (Queue, Uploads, Log + Transport bar)
│   ├── styles.css                # Dark-mode side panel styles
│   ├── parsers.js                # Multiline, Markdown (.md), and JSON (.json) wave parsers
│   └── app.js                    # Side panel state controller & file dropzone
└── README.md
```

## Load Unpacked in Chrome or Microsoft Edge

1. Unzip `flow-batch-automator.zip` so you have a standalone `flow-batch-automator/` folder containing `manifest.json`.
2. Open the Extensions page:
   - **Chrome**: navigate to `chrome://extensions`
   - **Edge**: navigate to `edge://extensions`
3. Enable **Developer mode** (top-right toggle in Chrome, left sidebar toggle in Edge).
4. Click **Load unpacked** and select the `flow-batch-automator/` folder.
5. Open a Google Flow project at `https://flow.google/` or `https://flow.google.com/`.
6. Click the **Flow Batch Automator** toolbar icon (or press `Ctrl+Shift+F` / `Cmd+Shift+F`) to open the Side Panel.

## Quick Workflow

### 1. Batch Upload Reference Plates (`Uploads` tab)
- Drag and drop `.png`, `.jpg`, `.jpeg`, or `.webp` files (max 20 MB/file), or use **Select Files** / **Select Folder**.
- Each file is hashed with `SHA-256` (`crypto.subtle.digest`) and auto-aliased from its filename (e.g., `Hero_Front.png` -> `Hero_Front`). You can edit any alias inline.
- Click **Upload Pending** to pre-upload plates into the active Flow project, or leave them pending—the prompt runner automatically uploads any un-cached `@Alias` plates before submitting a prompt and skips plates already cached for that `projectId`.

### 2. Queue Prompts & Import Waves (`Queue` tab)
- Configure per-batch settings (**Mode**, **Model**, **Aspect Ratio**, **Output Count**) and expand **Advanced** for **Pacing Delay (ms)**, **Download Subfolder**, **CDK overlay veil**, **Auto-rename in Flow**, and **Auto-download**.
- Paste multiline prompts (separated by blank lines) or click **Import .md / .json** to load wave files.
- Reference uploaded plates inline with `@Hero_Front` or `@{Hero_Front}`, or attach additional plates per card using the `+ Bind asset` dropdown.
- Use **Run**, **Pause**, **Stop**, and **Retry Failed** in the bottom transport bar.

### Example `.md` Wave Format (Waves of 6)

```markdown
## Wave_01

### Scene_01
Wide establishing shot of @Hero_Front standing before the obsidian gate at dusk, dramatic rim lighting.

### Scene_02
Close-up of @Hero_Front drawing @Runic_Blade, sparks illuminating the corridor.
```

### Example `.json` Wave Format

```json
{
  "waves": [
    {
      "name": "Wave_01",
      "prompts": [
        {
          "label": "Scene_01",
          "prompt": "Wide establishing shot of @Hero_Front at the obsidian gate.",
          "aliases": ["Hero_Front"]
        }
      ]
    }
  ]
}
```

## Notes & Troubleshooting

- **Debugger Banner**: Chrome/Edge displays a brief *"Flow Batch Automator started debugging this browser"* infobar while sending trusted `Input.dispatchMouseEvent` clicks to `Start generation`. The debugger automatically detaches after 12 seconds of inactivity.
- **Tab Reload Recovery**: Queue state is persisted in `chrome.storage.local` and kept alive via `chrome.alarms`, so refreshing or navigating back to the Flow tab resumes pending items automatically while running.
- **Flow UI Changes**: All Google Flow DOM selectors live in `shared/selectors.js` so any future Angular Material markup changes can be updated in one place.
