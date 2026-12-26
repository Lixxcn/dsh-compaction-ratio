/**
 * Automatic-compaction ratio: a small control plugin whose page changes when
 * DSH starts condensing long conversations.
 *
 * The trigger lives in this plugin's volatile Config so the browser form can
 * save it without restarting anything. On every accepted save, this Host half
 * copies the trigger into the `compaction-basic` child entry of the default
 * agent preset, together with the linked recent-retention ratio
 * (retainRatio = thresholdRatio * 16/90). Existing Sessions keep the preset
 * revision they started with; new Sessions receive the new pair.
 */

import z from '@deepseek-ai/schemastery'
import {
  COMPACTION_PLUGIN, DEFAULT_RATIO, MAX_RATIO, MIN_RATIO,
  applyRatio, clampRatio, findCompaction, linkedRetainRatio, needsWrite,
} from './ratio.js'

/** Row id shared by the patch, the settings namespace, and the browser form. */
const ROW_ID = 'compaction-ratio'
/** Declaration plugin that owns one agent preset. */
const PRESET_PLUGIN = '@deepseek-ai/dsh-agent-preset'

export const inject = ['configEditor']

export const Config = z.object({
  thresholdRatio: z.number().min(MIN_RATIO).max(MAX_RATIO).default(DEFAULT_RATIO).volatile(),
})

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
  ctx.logger?.info?.(
    `[${ROW_ID}] preset ${entry.options.config?.id ?? presetId ?? 'standard'} now compacts at ${wanted} `
    + `with retainRatio ${linkedRetainRatio(wanted)}`,
  )
}

/**
 * Read the current volatile ratio, clamped to the same bounds the schema declares.
 * @param {{ thresholdRatio: { get(): unknown } | number }} config - The plugin config.
 * @returns {number} A ratio rounded to two decimals inside the bounds.
 */
function currentRatio(config) {
  const field = config.thresholdRatio
  const raw = field !== null && typeof field === 'object' && typeof field.get === 'function' ? field.get() : field
  return clampRatio(raw)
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

  /**
   * Run the preset edit after any active HMR transaction. A settings save
   * commits the volatile config inside HMR's exclusive operation, while
   * configEditor.edit (rightly) refuses a nested transaction. HMR keeps its
   * execution context in `hmr.executing`; running through that context's
   * `run(undefined, ...)` queues our edit after the current one. When the
   * field is unavailable, the ordinary timer still works at boot and from
   * callers outside HMR.
   */
  const scheduleSync = (quiet) => {
    const run = () => { setTimeout(() => sync(quiet), 0) }
    const executing = ctx.get('hmr')?.executing
    if (executing !== undefined
      && typeof executing.getStore === 'function'
      && typeof executing.run === 'function'
      && executing.getStore() === true) {
      executing.run(undefined, run)
    } else {
      run()
    }
  }

  // Loader emits this on the owning fiber for every volatile-only config
  // change, including a write from the browser's Settings/config form.
  ctx.on('loader/volatile-update', () => { scheduleSync(false) })
  ctx.effect(() => {
    const timer = setTimeout(() => scheduleSync(true), 2500)
    return () => clearTimeout(timer)
  }, `${ROW_ID}: startup reconcile`)
}
