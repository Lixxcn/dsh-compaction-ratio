/**
 * Pure policy helpers for the compaction ratio plugin.
 *
 * The plugin exposes one control, thresholdRatio. The official compaction
 * backend resolves threshold and retention independently; this plugin keeps
 * the DSH 0.4 shipped defaults' relation (90% trigger, 16% recent retention)
 * whenever the user chooses a different trigger.
 */

/** `thresholdRatio` default declared by compaction-basic. */
export const DEFAULT_RATIO = 0.9
/** `retainRatio` default declared by compaction-basic. */
export const DEFAULT_RETAIN_RATIO = 0.16
/** Official defaults relate recent verbatim retention to the trigger by 16:90. */
export const RETAIN_FACTOR = DEFAULT_RETAIN_RATIO / DEFAULT_RATIO
/** Inclusive bounds offered by the control; compaction-basic accepts any ratio below 1. */
export const MIN_RATIO = 0.2
export const MAX_RATIO = 0.95
/** Ship-owned compaction backend mounted by every shipped agent preset. */
export const COMPACTION_PLUGIN = '@deepseek-ai/dsh-compaction-basic'

/**
 * Retention ratio paired with one trigger ratio, rounded to four decimal places.
 * @param {number} thresholdRatio - Trigger ratio in [0.2, 0.95].
 * @returns {number} Retention ratio equal to the trigger ratio times 16/90.
 */
export function linkedRetainRatio(thresholdRatio) {
  return Math.round(thresholdRatio * RETAIN_FACTOR * 10000) / 10000
}

/**
 * Clamp a value read from configuration to the control's supported bounds.
 * @param {unknown} raw - Configured threshold.
 * @returns {number} A ratio rounded to two decimals inside the bounds.
 */
export function clampRatio(raw) {
  const value = Number(raw)
  const bounded = Number.isFinite(value) ? Math.min(MAX_RATIO, Math.max(MIN_RATIO, value)) : DEFAULT_RATIO
  return Math.round(bounded * 100) / 100
}

/**
 * Find the compaction backend inside one preset plugin list, descending through
 * `cordis:group` rows, which keep their children in `config`.
 * @param {unknown} plugins - One preset's declared plugin list.
 * @returns {Record<string, unknown> | undefined} The compaction-basic row.
 */
export function findCompaction(plugins) {
  if (!Array.isArray(plugins)) return undefined
  for (const plugin of plugins) {
    if (plugin === null || typeof plugin !== 'object') continue
    if (plugin.name === COMPACTION_PLUGIN) return plugin
    if (Array.isArray(plugin.config)) {
      const nested = findCompaction(plugin.config)
      if (nested !== undefined) return nested
    }
  }
  return undefined
}

/**
 * Read one row's plain config object.
 * @param {Record<string, unknown> | undefined} row - The compaction-basic row.
 * @returns {Record<string, unknown> | undefined} Its config object, when present.
 */
function configOf(row) {
  const config = row?.config
  return config !== null && typeof config === 'object' && !Array.isArray(config) ? config : undefined
}

/**
 * Read the threshold declared on one compaction-basic row.
 * @param {Record<string, unknown> | undefined} row - The compaction-basic row.
 * @returns {number | undefined} The declared ratio, if any.
 */
export function readRatio(row) {
  const config = configOf(row)
  return config !== undefined && typeof config.thresholdRatio === 'number' ? config.thresholdRatio : undefined
}

/**
 * Decide whether a preset edit is needed. Restoring 80% clears the two fields
 * this plugin manages so the backend's own defaults take over again.
 * @param {Record<string, unknown> | undefined} row - The compaction-basic row.
 * @param {number} wanted - Requested threshold ratio.
 * @returns {boolean} Whether the preset needs a write.
 */
export function needsWrite(row, wanted) {
  const config = configOf(row)
  if (wanted === DEFAULT_RATIO) {
    return config !== undefined && ('thresholdRatio' in config || 'retainRatio' in config)
  }
  return config === undefined
    || config.thresholdRatio !== wanted
    || config.retainRatio !== linkedRetainRatio(wanted)
    || 'retainTokens' in config
}

/**
 * Apply one threshold to the compaction-basic row, linking retention to it.
 * At the 90% default both managed fields are removed, leaving the official
 * DSH 0.4 defaults (90% / 16%) in place.
 * @param {unknown} plugins - One preset's declared plugin list.
 * @param {number} wanted - Requested threshold ratio.
 * @returns {boolean} Whether a compaction-basic row was found and updated.
 */
export function applyRatio(plugins, wanted) {
  const row = findCompaction(plugins)
  if (row === undefined) return false
  const config = { ...(configOf(row) ?? {}) }
  if (wanted === DEFAULT_RATIO) {
    delete config.thresholdRatio
    delete config.retainRatio
  } else {
    config.thresholdRatio = wanted
    config.retainRatio = linkedRetainRatio(wanted)
    // retainRatio and retainTokens are mutually exclusive in compaction-basic.
    // The plugin owns the top-level retention setting while a non-default
    // trigger is active; modelPolicies overrides are left untouched.
    delete config.retainTokens
  }
  row.config = config
  return true
}
