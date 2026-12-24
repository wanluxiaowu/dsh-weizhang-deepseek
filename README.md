# 微账 · Codex

**在 DeepSeek Harness 输入框下方查看账户余额，以及本轮和整个会话花了多少钱。**

[下载 v1.0.1 安装包](https://github.com/wanluxiaowu/dsh-weizhang-codex/releases/tag/v1.0.1) · [使用说明与估价规则](WeiZhang-Codex/README.md) · [更新记录](CHANGELOG.md)

适用于 Windows 桌面版 DeepSeek Harness `0.3.0-rc.5`，非官方插件。底栏先显示原生 Token 速度、缓存命中率和上下文占用，再显示微账。空间不足时先收起费用明细，必要时余额换行。

![宽屏底栏在原生统计后显示余额、本轮和会话估算（模拟数据）](docs/dock.png)

## 快速开始

1. 在 Releases 下载 **`dsh-weizhang-codex-1.0.1.zip`** 并解压到长期保留的位置。想先体验，可以直接打开包里的 `微账-Codex-离线预览.html`，无需连接账号。
2. 在 Harness 打开 **插件 → 添加插件 → 安装第三方插件**。选择解压后的 **`WeiZhang-Codex` 子目录**，不要选整个仓库。这里应能看到 `cordis.patch.yml`。无需安装 Node.js，也不用给插件填写密钥。
3. 按提示重载，打开已有会话。点击余额查看充值、赠金、逐轮费用、模型占比和近 7 天排行；按 `Esc` 收起。使用本地目录安装后不要移动或删除该目录。

![离线预览：余额、用量、模型分布和明细入口，均为模拟数据](docs/preview.png)

## 余额和费用为什么不同？

余额来自官方 API Key 对应的钱包或 Harness 登录账户。费用用当前会话的 Token 用量和内置参考价估算，不会把同账号其他软件的消费算到本轮。会话可包含关联子任务，历史排行汇总本机可见会话，不按账号隔离。运行中约 30 秒刷新余额，空闲时约 5 分钟，也可手动刷新。

`≈` 表示估算，`—` 表示缺少用量或价格，`*` 表示沿用上次余额。内置费率并非实时同步，估价区间为北京时间 2026-12-24 至 2027-12-31。以实际账单为准。插件不存储 API Key；仅主机端通过宿主授权查询余额。详见[计费范围和隐私说明](WeiZhang-Codex/README.md)。

## 从源码构建

`WeiZhang-Codex/` 是可直接安装的插件，包含预构建的客户端。`preview/` 是离线演示源码，`tests/` 包含浏览器与宿主集成测试。以下命令在仓库根目录执行（开发环境 Node.js 24）：

```powershell
npm test             # 15 项核心测试，不依赖第三方包
npm ci               # 仅构建或运行集成测试时需要
npm run build        # 重建 client.js 和 dist 下的离线预览
npm run test:ui      # 需安装 Chrome，或设置 CHROME_PATH
```

可选：安装目标版本 Harness 后，设置 `DSHP` 为其 `resources/app/dsh/node_modules/@deepseek-ai` 目录，再执行 `npm run test:harness`。测试从本地宿主读取组件样式，在 Chrome 中用模拟数据校验 8 种宽度；不会向真实账户发起扣费请求。宿主升级后需要复核组件名与样式。

构建完成后执行 `python scripts/package-release.py`（Python 3.10+），在 `dist/` 生成安装 ZIP 和 SHA-256 校验文件。GitHub 自动生成的 Source code 压缩包不含离线 HTML，请优先使用发布附件。
