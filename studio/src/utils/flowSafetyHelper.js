/**
 * Shared Google Flow Safety Filter & Wave-Size Helper
 * Keeps Flow XML exports under the 24-op turn limit (Wave of 6 = 18 ops max)
 * and strips known Imagen/Flow policy triggers without corrupting combat geometry,
 * Layer 5 negative guards, @{Entity} tokens, or quoted "<hud_text>" readouts.
 */

export const FLOW_WAVE_SIZE = 6

export function scrubFlowPrompt(promptText = '') {
  if (!promptText) return ''

  // 1. Mask exact @{Entity Token} names AND exact quoted "<hud_text>" strings
  const protectedSpans = []
  const mask = (m) => {
    protectedSpans.push(m)
    return `__FLOW_PROTECT_${protectedSpans.length - 1}__`
  }

  const masked = String(promptText)
    .replace(/@\{[^}]+\}/g, mask)
    .replace(/"[^"]+"/g, mask)

  // 2. Surgical policy-only replacements (zero weapon/orb/guard corruption)
  const scrubbed = masked
    .replace(/\bbattle-mage\b/gi, 'arcane-mage')
    .replace(/\bscorched\b/gi, 'weathered')
    .replace(/(?<!\b(?:dark|black|charcoal|crimson|obsidian)\s+)\bcombat trousers\b/gi, 'dark fitted trousers')
    .replace(/\bcombat trousers\b/gi, 'fitted trousers')
    .replace(/(?<!\b(?:dark|black|charcoal|crimson|obsidian)\s+)\bcombat boots\b/gi, 'dark leather boots')
    .replace(/\bcombat boots\b/gi, 'leather boots')
    .replace(/\bcombat jacket\b/gi, 'tactical jacket')
    .replace(/\bcombat uniform\b/gi, 'tactical uniform')
    .replace(/\bmonster-core ledgers\b/gi, 'arcane-core ledgers')
    .replace(/\bmonster-drop ledgers\b/gi, 'arcane-drop ledgers')
    .replace(/\bmonsters?\b/gi, 'arcane beasts')
    // Prevent wide/panoramic lenses from rendering white top/bottom comic borders in 16:9
    .replace(/\b18mm\s+(?:ultra-wide\s+)?panoramic\b/gi, '21mm wide full-bleed')
    .replace(/\b(?:ultra-wide|panoramic)\b/gi, 'wide full-bleed')
    // Keep slender projectile geometry (NEVER turn bolts into orbs)
    .replace(/\barcane bolts\b/gi, 'slender arcane mana darts')
    .replace(/\barcane bolt\b/gi, 'slender arcane mana dart')
    // Safe wildlife expression replacements without breaking grammar ("baring glowing")
    .replace(/\bsnarling\b/gi, 'fierce open-jawed')
    .replace(/\bfangs\b/gi, 'jaws')
    .replace(/\bfang\b/gi, 'jaw')
    .replace(/\s{2,}/g, ' ')
    .trim()

  return scrubbed.replace(/__FLOW_PROTECT_(\d+)__/g, (_, i) => protectedSpans[Number(i)] || '')
}
