import test from 'node:test'
import assert from 'node:assert/strict'

import {
  COMPACTION_PLUGIN, DEFAULT_RATIO, applyRatio, findCompaction, linkedRetainRatio, needsWrite,
} from '../ratio.js'

function presetWith(compactionConfig) {
  const compaction = {
    id: 'compaction-basic',
    name: COMPACTION_PLUGIN,
    ...(compactionConfig === undefined ? {} : { config: compactionConfig }),
  }
  return [{
    id: 'compaction',
    name: 'cordis:group',
    config: [
      compaction,
      { id: 'command-compact', name: '@deepseek-ai/dsh-command-compact' },
    ],
  }]
}

test('retention keeps the official DSH 0.4 16:90 relation to the trigger', () => {
  assert.equal(DEFAULT_RATIO, 0.9)
  assert.equal(linkedRetainRatio(0.9), 0.16)
  assert.equal(linkedRetainRatio(0.6), 0.1067)
  assert.equal(linkedRetainRatio(0.5), 0.0889)
  assert.equal(linkedRetainRatio(0.2), 0.0356)
  assert.equal(linkedRetainRatio(0.43), 0.0764)
})

test('finds compaction-basic inside a preset group', () => {
  const plugins = presetWith({ thresholdRatio: 0.5 })
  assert.equal(findCompaction(plugins)?.id, 'compaction-basic')
  assert.equal(findCompaction([{ name: 'cordis:group', config: [] }]), undefined)
  assert.equal(findCompaction(undefined), undefined)
})

test('a non-default threshold writes both linked fields and preserves unrelated config', () => {
  const plugins = presetWith({ thresholdRatio: 0.9, retainRatio: 0.16, maxTokens: 8192, retainTokens: 4096 })
  assert.equal(applyRatio(plugins, 0.5), true)
  assert.deepEqual(findCompaction(plugins)?.config, {
    thresholdRatio: 0.5,
    retainRatio: 0.0889,
    maxTokens: 8192,
  })
  assert.equal(needsWrite(findCompaction(plugins), 0.5), false)
  assert.equal(needsWrite(findCompaction(plugins), 0.6), true)
})

test('restoring 90% removes only the two managed top-level fields', () => {
  const plugins = presetWith({ thresholdRatio: 0.5, retainRatio: 0.0889, maxTokens: 8192 })
  assert.equal(applyRatio(plugins, DEFAULT_RATIO), true)
  assert.deepEqual(findCompaction(plugins)?.config, { maxTokens: 8192 })
  assert.equal(needsWrite(findCompaction(plugins), DEFAULT_RATIO), false)
})

test('a missing config object is created for a non-default threshold', () => {
  const plugins = presetWith(undefined)
  assert.equal(needsWrite(findCompaction(plugins), 0.5), true)
  assert.equal(applyRatio(plugins, 0.5), true)
  assert.deepEqual(findCompaction(plugins)?.config, { thresholdRatio: 0.5, retainRatio: 0.0889 })
})

test('returns false when the preset no longer mounts compaction-basic', () => {
  assert.equal(applyRatio([{ id: 'x', name: 'other' }], 0.5), false)
  assert.equal(needsWrite(undefined, 0.5), true)
})
