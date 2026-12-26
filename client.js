window.__ModuleLoader__.load({
  id: 'dsh-compaction-ratio',
  factory(require) {
    const React = require('react')
    const { Modal } = require('@deepseek-ai/dsh-client-ui-primitives')
    const h = React.createElement

    const NS = 'compactionRatio'
    const PKG = 'dsh-compaction-ratio'
    const ROW_ID = 'compaction-ratio'
    const FIELD = 'thresholdRatio'
    const DEFAULT_PERCENT = 90
    const MIN_PERCENT = 20
    const MAX_PERCENT = 95
    const RETAIN_FACTOR = 0.16 / 0.9

    const zh = {
      title: '自动压缩触发比例',
      desc: '当上下文用量达到该比例时，DSH 会把较早的对话压缩成摘要，为后续内容腾出空间。',
      effective: '当上下文用量达到 {percent}% 时自动压缩。',
      retain: '压缩时逐字保留最近约 {retain}% 的原文（按“窗口减去输出预留”计算），其余更早的对话由模型生成摘要。',
      linked: '保留比例随触发比例联动：采用官方默认 90% 触发、16% 保留的比例（16:90）。',
      earlier: '更早压缩',
      later: '更晚压缩',
      save: '保存',
      saving: '保存中…',
      saved: '已保存，新会话生效',
      reset: '恢复默认',
      loading: '正在读取配置…',
      unavailable: '此配置当前不可用。',
      readonly: '当前配置为只读。',
      failed: '保存失败，请重试。',
      conflict: '配置已被其他页面修改，请刷新后重试。',
      note: '保存后对默认 Agent 预设的新会话生效；当前已开始的会话保留原有设置。',
      warning: '比例过低会频繁触发压缩，可能增加模型调用次数。',
      warningHigh: '高于约 90% 时，实际触发点可能受当前模型的 headroom（默认 32,768 tokens）限制，调整可能不会带来额外变化。',
      ariaSlider: '自动压缩触发比例',
      dock: '压缩阈值 {percent}%',
      dockLoading: '压缩阈值',
      dockAria: '自动压缩触发比例，当前 {percent}%',
      modalTitle: '自动压缩比例',
      close: '关闭',
    }

    const en = {
      title: 'Automatic compaction threshold',
      desc: 'When context usage reaches this percentage, DSH condenses older turns into a summary to make room for what follows.',
      effective: 'Compacts automatically at {percent}% context usage.',
      retain: 'At compaction, about the newest {retain}% of the message budget (context window minus the output reservation) is kept verbatim; older turns become a model-written summary.',
      linked: 'Retention follows the trigger at the official 16:90 relation (90% trigger / 16% retention).',
      earlier: 'Compact earlier',
      later: 'Compact later',
      save: 'Save',
      saving: 'Saving…',
      saved: 'Saved for new Sessions',
      reset: 'Restore default',
      loading: 'Reading configuration…',
      unavailable: 'This configuration is unavailable.',
      readonly: 'This configuration is read-only.',
      failed: 'Could not save. Try again.',
      conflict: 'The configuration changed elsewhere. Reload and try again.',
      note: 'Applies to new Sessions created with the default Agent preset. Sessions already running keep their current setting.',
      warning: 'A low threshold compacts often and may increase model calls.',
      warningHigh: 'Above about 90%, the effective trigger may be capped by the model headroom (32,768 tokens by default), so raising it further may change nothing.',
      ariaSlider: 'Automatic compaction threshold',
      dock: 'Compact at {percent}%',
      dockLoading: 'Compaction threshold',
      dockAria: 'Automatic compaction threshold, currently {percent}%',
      modalTitle: 'Automatic compaction',
      close: 'Close',
    }

    let localeCtx
    const EMPTY_SNAPSHOT = { status: 'loading', value: undefined, revision: undefined, writable: true }

    /** Re-render on a locale change and return the namespace-bound translator. */
    function useTranslate() {
      const [, force] = React.useReducer((value) => value + 1, 0)
      React.useEffect(() => localeCtx.locale.subscribe(force), [])
      return localeCtx.locale.bind(NS)
    }

    /** Follow the shared config form's snapshot; a missing form stays on the loading snapshot. */
    function useSnapshot(form) {
      const subscribe = React.useCallback(
        (listener) => form === undefined ? () => {} : form.subscribe(listener),
        [form],
      )
      const getSnapshot = React.useCallback(
        () => form === undefined ? EMPTY_SNAPSHOT : form.getSnapshot(),
        [form],
      )
      return React.useSyncExternalStore(subscribe, getSnapshot)
    }

    /** Stored or draft percentage clamped to the slider's bounds. */
    function percentOf(value) {
      const stored = typeof value?.[FIELD] === 'number' ? value[FIELD] : DEFAULT_PERCENT / 100
      return Math.min(MAX_PERCENT, Math.max(MIN_PERCENT, Math.round(stored * 100)))
    }

    /** Percentage of the message budget retained verbatim for one trigger percentage. */
    function retainPercent(percent) {
      return String(Math.round(percent * RETAIN_FACTOR * 10) / 10)
    }

    const styles = `
      .dsh-cr-card {
        display: flex; flex-direction: column; gap: 12px;
        padding: 16px; border: 1px solid var(--dsw-alias-border-l1);
        border-radius: 12px; background: var(--dsw-alias-bg-layer-1);
      }
      .dsh-cr-card-embedded { border: none; background: transparent; padding: 0; gap: 10px; }
      .dsh-cr-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
      .dsh-cr-head-embedded { justify-content: flex-end; }
      .dsh-cr-title { margin: 0; font-size: 14px; font-weight: 600; color: var(--dsw-alias-label-primary); }
      .dsh-cr-value {
        font-size: 22px; font-weight: 650; line-height: 1;
        color: var(--dsw-alias-brand-primary); font-variant-numeric: tabular-nums;
      }
      .dsh-cr-desc { margin: 0; font-size: 12px; line-height: 1.6; color: var(--dsw-alias-label-secondary); }
      .dsh-cr-effective { margin: 0; font-size: 13px; color: var(--dsw-alias-label-primary); }
      .dsh-cr-retain { margin: 0; font-size: 12px; line-height: 1.55; color: var(--dsw-alias-label-secondary); }
      .dsh-cr-range { width: 100%; height: 24px; margin: 0; accent-color: var(--dsw-alias-brand-primary); }
      .dsh-cr-scale { display: flex; justify-content: space-between; margin-top: -6px; font-size: 11px; color: var(--dsw-alias-label-secondary); }
      .dsh-cr-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .dsh-cr-btn {
        appearance: none; border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px;
        background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary);
        font: inherit; font-size: 12px; line-height: 1; padding: 8px 12px; cursor: pointer;
      }
      .dsh-cr-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
      .dsh-cr-btn:hover:not(:disabled) { border-color: var(--dsw-alias-brand-primary); }
      .dsh-cr-btn:disabled { cursor: default; opacity: .55; }
      .dsh-cr-btn-primary {
        background: var(--dsw-alias-button-primary-fill);
        border-color: var(--dsw-alias-button-primary-fill);
        color: var(--dsw-alias-label-primary-foreground);
      }
      .dsh-cr-btn-primary:hover:not(:disabled) {
        background: var(--dsw-alias-button-primary-hover);
        border-color: var(--dsw-alias-button-primary-hover);
      }
      .dsh-cr-dock-trigger {
        display: inline-flex; align-items: center; box-sizing: border-box;
        padding: 1px 8px; border: none; border-radius: var(--dsw-radius-sm);
        background: transparent; color: var(--dsw-alias-label-tertiary);
        font: inherit; font-size: 12px; line-height: 20px; white-space: nowrap;
        font-variant-numeric: tabular-nums; cursor: pointer;
      }
      .dsh-cr-dock-trigger:hover, .dsh-cr-dock-trigger[aria-expanded="true"] {
        background: var(--dsw-alias-interactive-bg-hover);
        color: var(--dsw-alias-label-secondary);
      }
      .dsh-cr-dock-trigger:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
      .dsh-cr-note { margin: 0; font-size: 11px; line-height: 1.5; color: var(--dsw-alias-label-secondary); }
      .dsh-cr-warn { margin: 0; font-size: 11px; line-height: 1.5; color: var(--dsw-alias-state-warn-primary); }
      .dsh-cr-error { margin: 0; font-size: 12px; color: var(--dsw-alias-state-error-primary); }
      .dsh-cr-ok { font-size: 12px; color: var(--dsw-alias-state-success-primary); }
    `

    function RatioControl({ form, embedded = false }) {
      const t = useTranslate()
      const snapshot = useSnapshot(form)
      const [draft, setDraft] = React.useState(null)
      const [phase, setPhase] = React.useState('idle')
      const headingId = React.useId()

      if (snapshot.status === 'loading') {
        return h('p', { className: 'dsh-cr-note', style: { padding: '4px 0' } }, t('loading'))
      }
      if (snapshot.status !== 'ready') {
        return h('p', { className: 'dsh-cr-note', style: { padding: '4px 0' } }, t('unavailable'))
      }

      const storedPercent = percentOf(snapshot.value)
      const percent = draft ?? storedPercent
      const retain = retainPercent(percent)
      const writable = snapshot.writable !== false
      const busy = phase === 'saving'
      const disabled = !writable || busy

      const write = async (nextPercent) => {
        setPhase('saving')
        try {
          const accepted = await form.mutate(
            [{ op: 'set', path: [FIELD], value: nextPercent / 100 }],
            snapshot.revision,
          )
          if (accepted) {
            setDraft(nextPercent)
            setPhase('saved')
          } else {
            setPhase('error')
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          setPhase(/revision|changed|conflict/i.test(message) ? 'conflict' : 'error')
        }
      }

      const save = () => {
        if (draft === null || draft === storedPercent) return
        void write(percent)
      }

      return h(embedded ? 'div' : 'section', {
        className: embedded ? 'dsh-cr-card dsh-cr-card-embedded' : 'dsh-cr-card',
        ...(embedded ? {} : { 'aria-labelledby': headingId }),
      },
        h('style', null, styles),
        h('div', { className: embedded ? 'dsh-cr-head dsh-cr-head-embedded' : 'dsh-cr-head' },
          embedded ? null : h('h4', { id: headingId, className: 'dsh-cr-title' }, t('title')),
          h('span', { className: 'dsh-cr-value', 'aria-hidden': 'true' }, `${percent}%`),
        ),
        embedded ? null : h('p', { className: 'dsh-cr-desc' }, t('desc')),
        h('p', { className: 'dsh-cr-effective' }, t('effective', { percent: String(percent) })),
        h('p', { className: 'dsh-cr-retain' }, t('retain', { retain })),
        h('input', {
          className: 'dsh-cr-range',
          type: 'range',
          min: String(MIN_PERCENT),
          max: String(MAX_PERCENT),
          step: '1',
          value: String(percent),
          disabled,
          'aria-label': t('ariaSlider'),
          'aria-valuetext': `${percent}%`,
          onChange: (event) => {
            setDraft(Number(event.target.value))
            setPhase('idle')
          },
        }),
        h('div', { className: 'dsh-cr-scale' },
          h('span', null, t('earlier')),
          h('span', null, t('later')),
        ),
        percent < 40 ? h('p', { className: 'dsh-cr-warn' }, t('warning')) : null,
        percent > 80 ? h('p', { className: 'dsh-cr-warn' }, t('warningHigh')) : null,
        h('p', { className: 'dsh-cr-note' }, t('linked')),
        h('div', { className: 'dsh-cr-row' },
          h('button', {
            type: 'button',
            className: 'dsh-cr-btn dsh-cr-btn-primary',
            disabled: disabled || phase === 'saved' || draft === null || draft === storedPercent,
            onClick: save,
          }, busy ? t('saving') : t('save')),
          h('button', {
            type: 'button',
            className: 'dsh-cr-btn',
            disabled,
            onClick: () => { void write(DEFAULT_PERCENT) },
          }, t('reset')),
          phase === 'saved' ? h('span', { className: 'dsh-cr-ok', role: 'status' }, t('saved')) : null,
        ),
        phase === 'error' ? h('p', { className: 'dsh-cr-error', role: 'status' }, t('failed')) : null,
        phase === 'conflict' ? h('p', { className: 'dsh-cr-error', role: 'status' }, t('conflict')) : null,
        !writable ? h('p', { className: 'dsh-cr-note' }, t('readonly')) : null,
        h('p', { className: 'dsh-cr-note' }, t('note')),
      )
    }

    /** Compact dock entry: its trigger opens the same control in a centered dialog. */
    function DockEntry({ form }) {
      const t = useTranslate()
      const snapshot = useSnapshot(form)
      const [open, setOpen] = React.useState(false)
      const ready = snapshot.status === 'ready'
      const percent = ready ? String(percentOf(snapshot.value)) : ''
      const label = ready ? t('dock', { percent }) : t('dockLoading')

      return h(React.Fragment, null,
        h('button', {
          type: 'button',
          className: 'dsh-cr-dock-trigger',
          'aria-label': ready ? t('dockAria', { percent }) : t('dockLoading'),
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          onClick: () => { setOpen(true) },
        }, label),
        h('style', null, styles),
        h(Modal, {
          open,
          onClose: () => { setOpen(false) },
          title: t('modalTitle'),
          closeLabel: t('close'),
        }, h(RatioControl, { form, embedded: true })),
      )
    }

    return {
      inject: ['slots', 'locale', 'configForms'],
      apply(ctx) {
        localeCtx = ctx
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'compaction-ratio: dictionaries')
        const form = ctx.configForms.get(ROW_ID)
        const PageSection = (props) => h(RatioControl, { form })
        const SessionEntry = () => h(DockEntry, { form })
        // The same control is the bundle's page section, the row's Configure page,
        // and the dialog opened from the composer dock.
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config',
          key: PKG,
        }, PageSection))
        ctx.slots.inject('plugins.row.config', () => ctx.slots.register({
          name: 'plugins.row.config',
          key: `${PKG}#${ROW_ID}`,
        }, PageSection))
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'compaction-ratio',
          order: 2,
        }, SessionEntry))
      },
    }
  },
})
