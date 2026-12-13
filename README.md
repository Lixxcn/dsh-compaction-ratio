# 压缩比例

在 **插件** 页面调整 DeepSeek Harness 自动压缩长对话的触发比例。

## 安装

在 **插件 → 添加插件** 中输入 `dsh-compaction-ratio`，安装后启用；或运行：

```sh
dsh plugin add dsh-compaction-ratio
```

## 使用

1. 打开侧边栏的 **插件**，进入 **已安装插件** 中的 **压缩比例**。
2. 拖动滑块，选择 20%–95% 之间的触发比例。
3. 点击 **保存**。

保存后，默认 Agent 预设的 `compaction-basic` 会使用新的 `thresholdRatio`。
**新会话生效**；已经开始的会话保留启动时的设置。点击 **恢复默认** 可回到 80%。

## 说明

- 比例表示上下文用量达到该百分比时，DSH 会把较早的对话压缩成摘要。
- 实际触发点还会受模型输出预留与 65,536 token headroom 限制；例如默认的 1M 上下文模型上，高于约 80% 的设置可能不会带来额外变化。
- 设置会写入当前 profile 的 `cordis.patch.yml` 中默认预设声明，因此该预设的插件列表会被固定为保存时的版本。升级 DSH 后如预设需要更新，重新安装或编辑该插件即可。
- 禁用或卸载本插件不会自动删除已经写入的预设覆盖；如需完全还原，请把比例恢复为 80% 并手动删除 profile 配置中的对应覆盖。
- 比例过低会频繁触发压缩，可能增加模型调用次数。

## English

Install it from **Plugins → Add plugin** with `dsh-compaction-ratio`, or run `dsh plugin add dsh-compaction-ratio`.
Open **Plugins** in the sidebar, open the **Compaction ratio** bundle under **Installed plugins**, move the slider, and click **Save**.
The saved ratio is written into the default Agent preset's `compaction-basic` entry and applies to new Sessions;
Sessions that already started keep their original setting. **Restore default** returns the trigger to 80%.
