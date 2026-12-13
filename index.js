/**
 * Automatic-compaction ratio: a small control plugin whose page changes when
 * DSH starts condensing long conversations.
 *
 * The ratio itself lives in this plugin's volatile Config so the browser form
 * can save it without restarting anything. On every accepted save, this Host
 * half copies the value into the `compaction-basic` child entry of the default
 * agent preset, because the live compaction engine is composed inside that
 * preset rather than in the profile root. Existing Sessions keep the preset
 * revision they started with; new Sessions receive the new ratio.
 */

import z from '@deepseek-ai/schemastery'

/** Row id shared by the patch, the settings namespace, and the browser form. */
const ROW_ID = 'compaction-ratio'
/** Ship-owned compaction backend mounted by every shipped agent preset. */
const COMPACTION_PLUGIN = '@deepseek-ai/dsh-compaction-basic'
/** Declaration plugin that owns one agent preset. */
const PRESET_PLUGIN = '@deepseek-ai/dsh-agent-preset'
/** `thresholdRatio` default declared by compaction-basic. */
const DEFAULT_RATIO = 0.8
/** Inclusive bounds offered by the control; compaction-basic accepts any ratio below 1. */
const MIN_RATIO = 0.2
const MAX_RATIO = 0.95

export const inject = ['configEditor']

export const Config = z.object({
  thresholdRatio: z.number().min(MIN_RATIO).max(MAX_RATIO).default(DEFAULT_RATIO).volatile(),
})

/**
 * Find the compaction backend inside one preset plugin list, descending through
 * `cordis:group` rows, which keep their children in `config`.
 * @param {unknown} plugins - One preset's declared plugin list.
 * @returns {Record<string, unknown> | undefined} The compaction-basic row.
 */
function findCompaction(plugins) {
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
 * Read the ratio already stored on one compaction-basic row.
 * @param {Record<string, unknown> | undefined} row - The compaction-basic row.
 * @returns {number | undefined} The declared ratio, if any.
 */
function readRatio(row) {
  const config = row?.config
  if (config === null || typeof config !== 'object' || Array.isArray(config)) return undefined
  return typeof config.thresholdRatio === 'number' ? config.thresholdRatio : undefined
}

/**
 * Skip a preset edit when its effective ratio already matches the requested one.
 * @param {Record<string, unknown> | undefined} row - The compaction-basic row.
 * @param {number} wanted - Requested ratio.
 * @returns {boolean} Whether the preset needs a write.
 */
function needsWrite(row, wanted) {
  const current = readRatio(row)
  return (current ?? DEFAULT_RATIO) !== wanted
}

/**
 * Apply one ratio to the compaction-basic row, removing the field when the
 * shipped default is restored so the preset does not pin a redundant value.
 * @param {Record<string, unknown>} plugins - One preset's declared plugin list.
 * @param {number} wanted - Requested ratio.
 * @returns {boolean} Whether a compaction-basic row was found and updated.
 */
function applyRatio(plugins, wanted) {
  const row = findCompaction(plugins)
  if (row === undefined) return false
  const current = row.config
  const config = current !== null && typeof current === 'object' && !Array.isArray(current) ? { ...current } : {}
  if (wanted === DEFAULT_RATIO) delete config.thresholdRatio
  else config.thresholdRatio = wanted
  row.config = config
  return true
}

/**
 * Copy one ratio into the preset declaration the default Agent resolves to.
 * @param {import('@deepseek-ai/cordis').Context} ctx - The plugin context.
 * @param {number} wanted - Requested ratio.
 * @returns {Promise<void>} Fulfillment after the preset write settles.
 */
async function publishRatio(ctx, wanted) {
  const editor = ctx.get('configEditor')
  if (editor === undefined) return
  const presets = ctx.get('agentPresets')
  let presetId
  try {
    presetId = (await presets?.resolve())?.id
  } catch {
    presetId = undefined
  }
  const candidates = editor.entries().filter(entry => (
    entry.options.name === PRESET_PLUGIN
    && (presetId === undefined || entry.options.config?.id === presetId)
  ))
  const entry = presetId === undefined
    ? candidates.find(candidate => candidate.options.config?.id === 'standard')
    : candidates[0]
  if (entry === undefined) {
    ctx.logger?.warn?.(`[${ROW_ID}] no agent preset declaration found for ${presetId ?? 'standard'}`)
    return
  }
  if (!needsWrite(findCompaction(entry.options.config?.plugins), wanted)) return
  await editor.edit(entry, (current) => {
    const changed = applyRatio(current?.plugins, wanted)
    if (!changed) throw new Error(`preset ${presetId ?? 'standard'} no longer mounts ${COMPACTION_PLUGIN}`)
    return current
  })
  ctx.logger?.info?.(`[${ROW_ID}] preset ${entry.options.config?.id ?? presetId ?? 'standard'} now compacts at ${wanted}`)
}

/**
 * Read the current volatile ratio, clamped to the same bounds the schema declares.
 * @param {{ thresholdRatio: { get(): unknown } | number }} config - The plugin config.
 * @returns {number} A ratio rounded to two decimals inside the bounds.
 */
function currentRatio(config) {
  const field = config.thresholdRatio
  const raw = field !== null && typeof field === 'object' && typeof field.get === 'function' ? field.get() : field
  const value = Number(raw)
  const bounded = Number.isFinite(value) ? Math.min(MAX_RATIO, Math.max(MIN_RATIO, value)) : DEFAULT_RATIO
  return Math.round(bounded * 100) / 100
}

/**
 * Watch this plugin's own settings namespace and republish the ratio after an
 * accepted form write. Also reconcile once after boot in case the preset was
 * regenerated while the saved ratio stayed in the profile.
 * @param {import('@deepseek-ai/cordis').Context} ctx - The plugin context.
 * @param {{ thresholdRatio: { get(): unknown } | number }} config - The plugin config.
 * @returns {void}
 */
export function apply(ctx, config) {
  const ownEntryId = ctx.fiber?.entry?.options?.id
  let tail = Promise.resolve()

  const sync = (quiet = false) => {
    const wanted = currentRatio(config)
    tail = tail
      .then(() => publishRatio(ctx, wanted))
      .catch((error) => {
        const message = error instanceof Error ? error.message : String(error)
        // A reload starts this plugin inside an HMR transaction, and timers created
        // there inherit it; the startup reconcile then cannot open a nested one.
        // The save-driven path runs outside HMR, so only that one reports.
        if (quiet && message.includes('HMR transactions cannot be nested')) return
        ctx.logger?.warn?.(`[${ROW_ID}] ${message}`)
      })
  }

  ctx.on('settings/document-updated', (ns) => {
    if (ownEntryId !== undefined && ns === ownEntryId) setTimeout(() => sync(), 0)
  })
  ctx.effect(() => {
    const timer = setTimeout(() => sync(true), 2500)
    return () => clearTimeout(timer)
  }, `${ROW_ID}: startup reconcile`)
}
