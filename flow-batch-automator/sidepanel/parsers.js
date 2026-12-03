/**
 * Parsers for multiline pasted prompts, .md wave files, and .json wave files
 * (e.g., Waves of 6) with @Alias and @{Alias} chip extraction.
 */

import { sanitizeAlias } from '../shared/upload-store.js';

const ALIAS_REGEX = /@\{([^}]+)\}|@([A-Za-z0-9][A-Za-z0-9_-]{0,47})/g;

export function extractAliasesFromPrompt(text = '') {
  const aliases = [];
  const seen = new Set();
  const str = String(text || '');
  let match;
  while ((match = ALIAS_REGEX.exec(str)) !== null) {
    const raw = match[1] || match[2] || '';
    const cleaned = sanitizeAlias(raw);
    const key = cleaned.toLowerCase();
    if (cleaned && !seen.has(key)) {
      seen.add(key);
      aliases.push(cleaned);
    }
  }
  return aliases;
}

export function parseMultilinePrompts(rawText = '', defaultWave = '') {
  const text = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!text) return [];

  // Split on blank lines first; if only one block with multiple lines, split line-by-line
  const blocks = text
    .split(/\n\s*\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  const rawEntries =
    blocks.length > 1
      ? blocks
      : text
          .split('\n')
          .map((line) => line.replace(/^\s*(?:[-*]|\d+[.)])\s+/, '').trim())
          .filter(Boolean);

  return rawEntries.map((prompt, i) => ({
    wave: defaultWave,
    label: `Prompt ${i + 1}`,
    prompt,
    aliases: extractAliasesFromPrompt(prompt)
  }));
}

export function parseMarkdownWaves(markdown = '') {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const items = [];
  let currentWave = '';
  let currentLabel = '';
  let buffer = [];

  const flush = () => {
    const prompt = buffer.join('\n').trim();
    if (prompt) {
      items.push({
        wave: currentWave,
        label: currentLabel || `Prompt ${items.length + 1}`,
        prompt,
        aliases: extractAliasesFromPrompt(prompt)
      });
    }
    buffer = [];
    currentLabel = '';
  };

  for (const line of lines) {
    const trimmed = line.trim();

    // Wave heading: ## Wave 1 ...
    const waveMatch = trimmed.match(/^#{1,2}\s+(.+)$/);
    if (waveMatch) {
      flush();
      currentWave = waveMatch[1].trim();
      continue;
    }

    // Scene/Prompt heading: ### Scene 01 ...
    const sceneMatch = trimmed.match(/^#{3,6}\s+(.+)$/);
    if (sceneMatch) {
      flush();
      currentLabel = sceneMatch[1].trim();
      continue;
    }

    // Horizontal rule separator
    if (/^---+$/.test(trimmed)) {
      flush();
      continue;
    }

    // Numbered/bulleted single-line prompt when not inside a headed scene
    const listMatch = !currentLabel && !buffer.length ? trimmed.match(/^(?:[-*]|\d+[.)])\s+(.+)$/) : null;
    if (listMatch) {
      items.push({
        wave: currentWave,
        label: `Prompt ${items.length + 1}`,
        prompt: listMatch[1].trim(),
        aliases: extractAliasesFromPrompt(listMatch[1])
      });
      continue;
    }

    if (trimmed) {
      buffer.push(line);
    } else if (buffer.length && !currentLabel) {
      flush();
    }
  }
  flush();

  return items;
}

export function parseJsonWaves(jsonText = '') {
  const parsed = JSON.parse(jsonText);
  const items = [];

  const pushEntry = (entry, waveName = '') => {
    if (typeof entry === 'string') {
      const prompt = entry.trim();
      if (!prompt) return;
      items.push({
        wave: waveName,
        label: `Prompt ${items.length + 1}`,
        prompt,
        aliases: extractAliasesFromPrompt(prompt)
      });
      return;
    }
    if (entry && typeof entry === 'object') {
      const prompt = String(entry.prompt || entry.text || entry.description || '').trim();
      if (!prompt) return;
      const explicitAliases = Array.isArray(entry.aliases)
        ? entry.aliases.map((a) => sanitizeAlias(a))
        : Array.isArray(entry.assets)
          ? entry.assets.map((a) => sanitizeAlias(a))
          : [];
      const extracted = extractAliasesFromPrompt(prompt);
      const mergedAliases = Array.from(new Set([...explicitAliases, ...extracted]));
      items.push({
        wave: String(entry.wave || waveName || ''),
        label: String(entry.label || entry.id || entry.scene || `Prompt ${items.length + 1}`),
        prompt,
        aliases: mergedAliases
      });
    }
  };

  if (Array.isArray(parsed)) {
    parsed.forEach((entry) => pushEntry(entry));
  } else if (parsed && typeof parsed === 'object') {
    if (Array.isArray(parsed.waves)) {
      parsed.waves.forEach((w, idx) => {
        const waveName = String(w.name || w.wave || `Wave_${idx + 1}`);
        const list = Array.isArray(w.prompts) ? w.prompts : Array.isArray(w.items) ? w.items : [];
        list.forEach((entry) => pushEntry(entry, waveName));
      });
    } else if (Array.isArray(parsed.prompts)) {
      parsed.prompts.forEach((entry) => pushEntry(entry, String(parsed.wave || '')));
    } else if (Array.isArray(parsed.scenes)) {
      parsed.scenes.forEach((entry) => pushEntry(entry, String(parsed.wave || '')));
    }
  }

  return items;
}
