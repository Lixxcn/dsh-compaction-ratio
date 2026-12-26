# 压缩比例

在 **插件** 页面或会话输入框下方调整 DeepSeek Harness 自动压缩长对话的触发比例。

> 2.0.0 起适配 DSH `0.4.0-alpha.2` 及更高版本（`0.3.x` 请继续使用 1.1.0）。

## 安装

在 **插件 → 添加插件** 中输入 `dsh-compaction-ratio`，安装后启用；或运行：

```sh
dsh plugin add dsh-compaction-ratio
```

## 使用

- **插件页面**：打开侧边栏的 **插件**，进入 **已安装插件** 中的 **压缩比例**，拖动滑块后点击 **保存**。
- **会话页面**：在输入框下方、上下文用量圆环旁点击 **压缩阈值 XX%**，在打开的对话框中调整并保存。

两个入口编辑同一份设置。保存后，默认 Agent 预设的 `compaction-basic` 会使用新的 `thresholdRatio`，并按 16:90 联动写入 `retainRatio`。
**新会话生效**；已经开始的会话保留启动时的设置。点击 **恢复默认** 可回到 90%，同时移除这两个覆盖值。

## 保留比例如何联动

DSH 0.4 的官方默认值是 90% 触发；启用 `retainTail` 时 `retainRatio` 默认是 16%。插件以这组默认值为基准保持两者联动：

```text
retainRatio = thresholdRatio × 16 / 90
```

| 触发比例 | 保留比例（启用 `retainTail` 时按 `W − O` 计算） |
|---|---|
| 90% | 16%（官方默认） |
| 60% | 10.67% |
| 50% | 8.89% |
| 20% | 3.56% |

其中 `W` 是模型上下文窗口，`O` 是该请求预留的输出 token 数。保留比例不是阈值本身的百分比，也不是整个窗口的百分比。DSH 0.4 默认 `retainTail: false`，此时不会按这个比例保留原文尾部；插件仍会写入与触发比例联动的 `retainRatio`。

## 说明

- 自动压缩仍由官方 `@deepseek-ai/dsh-compaction-basic` 完成；插件只改默认预设中的配置，不实现另一套压缩。
- 降低触发比例会同时降低近期原文的保留量，更多近期细节将依赖模型摘要。
- DSH 0.4 的实际触发点是 `floor(min(W × thresholdRatio, W − headroomTokens))`，默认 `headroomTokens` 为 32,768；例如 1M 窗口下高于约 96.7% 的设置不会再提前触发，小窗口会更早受 headroom 限制。
- 设置会写入当前 profile 的 `cordis.patch.yml` 中默认预设声明，因此该预设的插件列表会被固定为保存时的版本。升级 DSH 后如预设需要更新，重新安装或编辑该插件即可。
- 插件管理 `compaction-basic` 顶层的 `thresholdRatio` 与 `retainRatio`；如果你在同一行使用按模型覆盖的 `modelPolicies`，这些覆盖仍然优先，可能不会随本插件联动。设为非默认比例时，与 `retainRatio` 互斥的顶层 `retainTokens` 会被移除。
- 禁用或卸载本插件不会自动删除已经写入的预设覆盖；如需完全还原，请先把比例恢复为 90%。
- 比例过低会频繁触发压缩，可能增加模型调用次数。

## English

Install it from **Plugins → Add plugin** with `dsh-compaction-ratio`, or run `dsh plugin add dsh-compaction-ratio`.

Set the trigger from either **Plugins → Installed plugins → Compaction ratio**, or from the **Compact at XX%** pill below the composer next to the context meter. Both open the same control. The saved ratio is written into the default Agent preset's `compaction-basic` entry together with a linked `retainRatio = thresholdRatio × 16 / 90` (the DSH 0.4 official 90% / 16% defaults), and applies to new Sessions; Sessions that already started keep their original setting. **Restore default** returns the trigger to 90% and removes both overrides.

Retention is a fraction of `W − O` (context window minus the routed output reservation) when `retainTail` is enabled; `retainTail` defaults to `false` in DSH 0.4, in which case the linked `retainRatio` has no effect. The plugin only configures the official `compaction-basic`; it does not implement compaction itself. Per-model `modelPolicies` in the same entry still override these top-level values. DSH 0.4 triggers at `floor(min(W × thresholdRatio, W − 32768))` by default, without deducting the output reservation.
