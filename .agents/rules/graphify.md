---
trigger: model_decision
description: Consult the graphify knowledge graph at graphify-out/ ONLY when graphify-out/graph.json exists in the workspace.
---

## graphify

Rules:
- Apply these rules **ONLY** when `graphify-out/graph.json` exists in the active workspace (otherwise ignore completely and do not run `graphify update .`).
- When `graphify-out/graph.json` exists, start codebase/architecture lookups with `graphify query "<question>"`, `graphify path "<A>" "<B>"`, `graphify explain "<concept>"`, or `graphify section "<heading>"`.
- If `graphify-out/wiki/index.md` exists, navigate it instead of reading raw files; read `graphify-out/GRAPH_REPORT.md` only when scoped queries are insufficient.
- When `graphify-out/graph.json` exists and code files were modified, run `graphify update .` (AST-only, zero API cost).
