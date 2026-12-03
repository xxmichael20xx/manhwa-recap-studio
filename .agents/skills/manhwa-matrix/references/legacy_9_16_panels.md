# Legacy 9:16 Vertical Multi-Panel Rules (Series 01–06 Only)

- **Format 1 (`9:16 Vertical Webtoon 1080x1920` — ~70% Multi-Panel / ~30% Hero Ratio):**
  - **Tier A (~30%, 5–8s hold):** `Full-bleed cinematic hero plate. [Description]. [Franchise Art Style Directive], vertical 9:16.`
  - **Tier B (~50%, 6–9s hold):** `2D Korean webtoon manhwa illustration, sharp black ink linework, high contrast cel shading. Dual-panel vertical 9:16 split strip. In the upper panel, [Active speaker/action]. In the lower panel, [Tagged partner reaction/consequence].`
  - **Tier C (~20%, 7–12s hold):** `2D Korean webtoon manhwa illustration, sharp black ink linework, high contrast cel shading. Three-panel vertical 9:16 strip. In the upper panel, [Beat 1]. In the middle panel, [Beat 2]. In the lower panel, [Beat 3].` *(Never use colon labels `Top:/Middle:/Bottom:` or inject combat boilerplate into calm scenes).*
  - **Anti-Modulo Rule:** Layout tiers must NEVER be assigned via index modulo (`i % 3`). Every layout tier must deterministically match the scene's emotional tension and narrative staging. Calm dialogue and interaction stages are strictly locked to Tier B or Tier A; Tier C dynamic action strips are reserved strictly for active physical combat beats.
- **Two-Panel Dialogue Co-Anchoring (9:16):** When 2 characters interact or converse in 9:16, bind **BOTH** in `<character_refs>` and `Featuring @{...}` (upper panel speaker, lower panel listener; zero anonymous role nouns).
