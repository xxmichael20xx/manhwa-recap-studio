/**
 * studio/scripts/lib/rpgLedgerCore.js
 *
 * Shared deterministic RPG state-ledger helpers for audit-script.js,
 * audit-matrix.js (C13/C14), and audit-rpg-ledger.js.
 */

const ONES = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19
}

const TENS = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90
}

/**
 * Parse numeric literals (integers, decimals, comma-formatted) or English number words (0..999).
 */
export function parseEnglishNumber(token) {
  const clean = String(token || '').trim().toLowerCase().replace(/,/g, '')
  if (!clean) return null
  if (/^-?\d+(?:\.\d+)?$/.test(clean)) return Number(clean)

  const parts = clean.replace(/\band\b/g, ' ').split(/[\s-]+/).filter(Boolean)
  if (parts.length === 0) return null

  let total = 0
  let current = 0
  let matched = false
  for (const part of parts) {
    if (Object.prototype.hasOwnProperty.call(ONES, part)) {
      current += ONES[part]
      matched = true
    } else if (Object.prototype.hasOwnProperty.call(TENS, part)) {
      current += TENS[part]
      matched = true
    } else if (part === 'hundred') {
      current = (current || 1) * 100
      matched = true
    } else if (part === 'thousand') {
      total += (current || 1) * 1000
      current = 0
      matched = true
    } else {
      return null
    }
  }
  return matched ? total + current : null
}

/**
 * Extract normalized episode number (e.g. "EP01_Title" -> 1, "EP12" -> 12).
 */
export function extractEpisodeNumber(epKey) {
  const m = String(epKey || '').trim().match(/^EP0*(\d+)(?:_|$)/i)
  return m ? parseInt(m[1], 10) : null
}

/**
 * Resolve an episode key in rpg_state_ledger.episodes supporting both full IDs and "EP01" short keys.
 */
export function resolveLedgerEpKey(episodesObj, episodeId) {
  if (!episodesObj || typeof episodesObj !== 'object') {
    return { key: null, keys: [], index: -1 }
  }
  const keys = Object.keys(episodesObj)
  if (Object.prototype.hasOwnProperty.call(episodesObj, episodeId)) {
    return { key: episodeId, keys, index: keys.indexOf(episodeId) }
  }
  const targetNum = extractEpisodeNumber(episodeId)
  if (targetNum !== null) {
    const idx = keys.findIndex(k => extractEpisodeNumber(k) === targetNum)
    if (idx !== -1) return { key: keys[idx], keys, index: idx }
  }
  const lowerId = String(episodeId || '').toLowerCase()
  const prefixIdx = keys.findIndex(k => lowerId.startsWith(k.toLowerCase()) || k.toLowerCase().startsWith(lowerId))
  return { key: prefixIdx !== -1 ? keys[prefixIdx] : null, keys, index: prefixIdx }
}

/**
 * Deep-clone plain JSON-compatible state safely.
 */
export function cloneState(obj) {
  return obj ? JSON.parse(JSON.stringify(obj)) : {}
}

/**
 * Apply an absolute `set` or relative `delta` object onto a mutable RPG state snapshot.
 */
export function applyRpgStateMutation(state, payload, mode = 'set') {
  if (!payload || typeof payload !== 'object') return
  const isDelta = mode === 'delta'

  const setOrAdd = (obj, key, rawVal) => {
    const num = Number(rawVal)
    if (Number.isNaN(num)) {
      if (!isDelta) obj[key] = rawVal
      return
    }
    obj[key] = isDelta ? Number(obj[key] || 0) + num : num
  }

  if (payload.lv !== undefined && payload.lv !== null) setOrAdd(state, 'level', payload.lv)
  if (payload.level !== undefined && payload.level !== null) setOrAdd(state, 'level', payload.level)
  if (payload.exp !== undefined && payload.exp !== null) setOrAdd(state, 'exp', payload.exp)
  if (payload.exp_to_next !== undefined && payload.exp_to_next !== null) setOrAdd(state, 'exp_to_next', payload.exp_to_next)

  if (payload.hp !== undefined && payload.hp !== null) {
    state.hp = typeof state.hp === 'object' && state.hp !== null ? state.hp : { current: 0, max: 0 }
    const hpFrac = String(payload.hp).match(/^(\d+)\s*\/\s*(\d+)$/)
    if (hpFrac && !isDelta) {
      state.hp.current = Number(hpFrac[1])
      state.hp.max = Number(hpFrac[2])
    } else if (typeof payload.hp === 'object') {
      if (payload.hp.current !== undefined) setOrAdd(state.hp, 'current', payload.hp.current)
      if (payload.hp.max !== undefined) setOrAdd(state.hp, 'max', payload.hp.max)
    } else {
      setOrAdd(state.hp, 'current', payload.hp)
    }
  }
  if (payload.max_hp !== undefined && payload.max_hp !== null) {
    state.hp = typeof state.hp === 'object' && state.hp !== null ? state.hp : { current: 0, max: 0 }
    setOrAdd(state.hp, 'max', payload.max_hp)
  }

  if (payload.mp !== undefined && payload.mp !== null) {
    state.mp = typeof state.mp === 'object' && state.mp !== null ? state.mp : { current: 0, max: 0 }
    const mpFrac = String(payload.mp).match(/^(\d+)\s*\/\s*(\d+)$/)
    if (mpFrac && !isDelta) {
      state.mp.current = Number(mpFrac[1])
      state.mp.max = Number(mpFrac[2])
    } else if (typeof payload.mp === 'object') {
      if (payload.mp.current !== undefined) setOrAdd(state.mp, 'current', payload.mp.current)
      if (payload.mp.max !== undefined) setOrAdd(state.mp, 'max', payload.mp.max)
    } else {
      setOrAdd(state.mp, 'current', payload.mp)
    }
  }
  if (payload.max_mp !== undefined && payload.max_mp !== null) {
    state.mp = typeof state.mp === 'object' && state.mp !== null ? state.mp : { current: 0, max: 0 }
    setOrAdd(state.mp, 'max', payload.max_mp)
  }

  // Stats (nested or flat STR/AGI/INT/VIT/DEX)
  const statKeys = ['STR', 'AGI', 'INT', 'VIT', 'DEX', 'unspent_points']
  const nestedStats = payload.stats && typeof payload.stats === 'object' ? payload.stats : null
  if (nestedStats) {
    state.stats = typeof state.stats === 'object' && state.stats !== null ? state.stats : {}
    for (const [k, v] of Object.entries(nestedStats)) {
      setOrAdd(state.stats, k, v)
    }
  }
  for (const sk of statKeys) {
    if (payload[sk] !== undefined && payload[sk] !== null) {
      state.stats = typeof state.stats === 'object' && state.stats !== null ? state.stats : {}
      setOrAdd(state.stats, sk, payload[sk])
    }
  }

  // Franchise-declared resource pools (e.g. real_lifespan, bound_span, tradeable_span, harvested_lifespan)
  if (payload.pools && typeof payload.pools === 'object') {
    state.pools = typeof state.pools === 'object' && state.pools !== null ? state.pools : {}
    for (const [pk, pv] of Object.entries(payload.pools)) {
      setOrAdd(state.pools, pk, pv)
    }
  }
  for (const pk of ['real_lifespan', 'bound_span', 'tradeable_span', 'harvested_lifespan', 'bound_chrono', 'tradeable_chrono', 'harvested_chrono']) {
    if (payload[pk] !== undefined && payload[pk] !== null) {
      state.pools = typeof state.pools === 'object' && state.pools !== null ? state.pools : {}
      setOrAdd(state.pools, pk, payload[pk])
    }
  }

  // Currency / silver
  if (payload.silver !== undefined && payload.silver !== null) {
    state.inventory = typeof state.inventory === 'object' && state.inventory !== null ? state.inventory : {}
    setOrAdd(state.inventory, 'silver', payload.silver)
    setOrAdd(state, 'silver', payload.silver)
  }
  if (payload.currency !== undefined && payload.currency !== null && typeof payload.currency === 'object') {
    state.currency = typeof state.currency === 'object' && state.currency !== null ? state.currency : {}
    for (const [ck, cv] of Object.entries(payload.currency)) {
      setOrAdd(state.currency, ck, cv)
    }
  }

  // Multiplier tracking
  if (payload.multiplier && typeof payload.multiplier === 'object') {
    state.multiplier = typeof state.multiplier === 'object' && state.multiplier !== null ? state.multiplier : {}
    for (const [mk, mv] of Object.entries(payload.multiplier)) {
      if (mk === 'total_exp_earned' || mk === 'total_casts' || mk === 'value' || mk === 'tier') {
        setOrAdd(state.multiplier, mk, mv)
      } else if (!isDelta) {
        state.multiplier[mk] = mv
      }
    }
  }
}

/**
 * Parse structured numeric RPG fields from a compact <hud_text> string.
 */
export function extractHudValues(hudText) {
  const txt = String(hudText || '')
  const out = { stats: {}, pools: {} }

  const lvM = txt.match(/\b(?:LV\.?|LEVEL)\s*[:=]?\s*(\d+)\b/i)
  if (lvM) out.lv = Number(lvM[1])

  const hpM = txt.match(/\bHP\s*[:=]?\s*(\d+)(?:\s*\/\s*(\d+))?\b/i)
  if (hpM) {
    out.hp = Number(hpM[1])
    if (hpM[2]) out.max_hp = Number(hpM[2])
  }

  const mpM = txt.match(/\bMP\s*[:=]?\s*(\d+)(?:\s*\/\s*(\d+))?\b/i)
  if (mpM) {
    out.mp = Number(mpM[1])
    if (mpM[2]) out.max_mp = Number(mpM[2])
  }

  const expM = txt.match(/\bEXP\s*[:=]?\s*([\d,]+)(?:\s*\/\s*([\d,]+))?\b/i)
  if (expM) {
    out.exp = Number(expM[1].replace(/,/g, ''))
    if (expM[2]) out.exp_to_next = Number(expM[2].replace(/,/g, ''))
  }

  for (const sk of ['STR', 'AGI', 'INT', 'VIT', 'DEX']) {
    const sm = txt.match(new RegExp(`\\b${sk}\\s*[:=]?\\s*(\\d+)\\b`, 'i'))
    if (sm) out.stats[sk] = Number(sm[1])
  }

  const silverM = txt.match(/\bSILVER\s*[:=]?\s*([\d,]+)\b/i)
  if (silverM) out.silver = Number(silverM[1].replace(/,/g, ''))

  const poolPatterns = [
    ['real_lifespan', /\bREAL\s+(?:LIFESPAN|LONGEVITY)\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)\s*(?:YRS?|YEARS?)?\b/i],
    ['bound_span', /\bBOUND\s+SPAN\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)\s*(?:YRS?|YEARS?)?\b/i],
    ['tradeable_span', /\bTRADEABLE\s+SPAN\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)\s*(?:YRS?|YEARS?)?\b/i],
    ['harvested_lifespan', /\bHARVESTED\s+(?:LIFESPAN|SPAN)\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)\s*(?:YRS?|YEARS?)?\b/i],
    ['bound_chrono', /\bBOUND\s+CHRONO\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)\b/i],
    ['tradeable_chrono', /\bTRADEABLE\s+CHRONO\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)\b/i],
    ['harvested_chrono', /\bHARVESTED\s+CHRONO\s*[:=]?\s*([+-]?\d+(?:\.\d+)?)\b/i]
  ]
  for (const [poolKey, rx] of poolPatterns) {
    const pm = txt.match(rx)
    if (pm) out.pools[poolKey] = Number(pm[1])
  }

  return out
}
