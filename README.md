# 压缩比例

在 **插件** 页面或会话输入框下方调整 DeepSeek Harness 自动压缩长对话的触发比例。

## 安装

在 **插件 → 添加插件** 中输入 `dsh-compaction-ratio`，安装后启用；或运行：

```sh
dsh plugin add dsh-compaction-ratio
```

## 使用

- **插件页面**：打开侧边栏的 **插件**，进入 **已安装插件** 中的 **压缩比例**，拖动滑块后点击 **保存**。
- **会话页面**：在输入框下方、上下文用量圆环旁点击 **压缩阈值 XX%**，在打开的对话框中调整并保存。

两个入口编辑同一份设置。保存后，默认 Agent 预设的 `compaction-basic` 会使用新的 `thresholdRatio`，并按 5:1 联动写入 `retainRatio`。
**新会话生效**；已经开始的会话保留启动时的设置。点击 **恢复默认** 可回到 80%，同时移除这两个覆盖值。

## 保留比例如何联动

官方默认值是 80% 触发、16% 近期原文逐字保留。插件保持这个比例不变：

```text
retainRatio = thresholdRatio × 0.2
```

| 触发比例 | 保留比例（按 `W − O` 计算） |
|---|---|
| 80% | 16%（官方默认） |
| 60% | 12% |
| 50% | 10% |
| 20% | 4% |

其中 `W` 是模型上下文窗口，`O` 是该请求预留的输出 token 数。保留比例不是阈值本身的百分比，也不是整个窗口的百分比。

## 说明

- 自动压缩仍由官方 `@deepseek-ai/dsh-compaction-basic` 完成；插件只改默认预设中的配置，不实现另一套压缩。
- 降低触发比例会同时降低近期原文的保留量，更多近期细节将依赖模型摘要。
- 实际触发点还会受输出预留与 65,536 token headroom 限制；例如 1M 窗口、128k 输出预留时，高于约 80% 的设置可能不会带来额外变化。
- 设置会写入当前 profile 的 `cordis.patch.yml` 中默认预设声明，因此该预设的插件列表会被固定为保存时的版本。升级 DSH 后如预设需要更新，重新安装或编辑该插件即可。
- 插件管理 `compaction-basic` 顶层的 `thresholdRatio` 与 `retainRatio`；如果你在同一行使用按模型覆盖的 `modelPolicies`，这些覆盖仍然优先，可能不会随本插件联动。设为非默认比例时，与 `retainRatio` 互斥的顶层 `retainTokens` 会被移除。
- 禁用或卸载本插件不会自动删除已经写入的预设覆盖；如需完全还原，请先把比例恢复为 80%。
- 比例过低会频繁触发压缩，可能增加模型调用次数。

## English

Install it from **Plugins → Add plugin** with `dsh-compaction-ratio`, or run `dsh plugin add dsh-compaction-ratio`.

Set the trigger from either **Plugins → Installed plugins → Compaction ratio**, or from the **Compact at XX%** pill below the composer next to the context meter. Both open the same control. The saved ratio is written into the default Agent preset's `compaction-basic` entry together with a linked `retainRatio = thresholdRatio × 0.2` (the official 80% / 16% relation), and applies to new Sessions; Sessions that already started keep their original setting. **Restore default** returns the trigger to 80% and removes both overrides.

Retention is a fraction of `W − O` (context window minus the routed output reservation), not a fraction of the trigger or of the full window. The plugin only configures the official `compaction-basic`; it does not implement compaction itself. Per-model `modelPolicies` in the same entry still override these top-level values.
