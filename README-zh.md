# DSHX

**DeepSeek Harness 安卓启动器 —— 基于 DSHA 的社区衍生版 / fork**  
在 Android 11+ arm64 手机上运行完整的 DeepSeek Harness：自带 Ubuntu rootfs、DSH Web 服务、适配触屏的 Web UI 与插件生态。

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/ljw02012/DSHX?sort=date&color=blue)](https://github.com/ljw02012/DSHX/releases)
[![Android](https://img.shields.io/badge/Android-11%2B-3DDC84?logo=android&logoColor=white)](https://github.com/ljw02012/DSHX/releases)
[![arm64](https://img.shields.io/badge/arch-arm64--v8a-lightgrey)](https://github.com/ljw02012/DSHX/releases)

[English](README.md) · **简体中文** · [更新记录](CHANGELOG.md) · [上游与署名](UPSTREAM.md) · [Releases](https://github.com/ljw02012/DSHX/releases) · [移动插件独立仓库](https://github.com/ljw02012/dsh-plugin-dshx-mobile)

> **DSHX 不是官方 DSHA 应用。** 它是 [DSHA](https://github.com/DSH-APP/DSHA) 的社区衍生版 / fork（DSHA 本身继承自 [@qiannianhuanxiang](https://github.com/qiannianhuanxiang) 的原始 DSHA），保留 MIT 许可与上游署名，与 DSHA、DeepSeek 官方无隶属或背书关系。上游关系、来源与改动清单见 [UPSTREAM.md](UPSTREAM.md)。

## 当前版本

| 项目 | 值 |
|---|---|
| 应用 | **DSHX**（包名 `com.dshx.android`） |
| 源码版本 | `0.3.6-20261220.1726-dsh0.3.0-rc.4` · build **366** |
| 内置环境 | DSH 0.3.0-rc.4 · Ubuntu 24.04 arm64 · Node.js 24.22.3 · pnpm 10.34.5 |
| APK | 约 555 MiB · Android 11+（API 30）· arm64-v8a |
| 签名 | 本地测试证书 SHA-256 `b837214591f2bfdeadbee879ea168ddda12bc57e0c51fcdac32a4281031dfcab` —— **本地测试构建，非官方发布** |
| 界面 | 细化 Material 3；10 种语言（zh / zh-Hant / en / ru / ja / ko / ar / pt / la / fr） |
| 分支 | `master` |
| 许可 | MIT（继承自 DSHA；见 `LICENSE` 与 `UPSTREAM.md`） |

本仓库的源码构建都是**本地测试签名预发布**；DSHA 的完整构建/签名流水线仍保留在 `tools/` 与 `.github/` 中，但正式发布证书不在仓库里。

## Releases（初版到当前）

全部发布在 [GitHub Releases](https://github.com/ljw02012/DSHX/releases)，每个 release 都附带 **DSHX APK**、`.sha256`、源码补丁与中文更新说明：

| 版本 | Build | Tag | 主要变化 |
|---|---:|---|---|
| 0.3.0 | 360 | [v0.3.0](https://github.com/ljw02012/DSHX/releases/tag/v0.3.0) | 内置 DSH 升级到 0.3.0-rc.4；DSHA 基线的起点构建 |
| 0.3.1 | 361 | [v0.3.1](https://github.com/ljw02012/DSHX/releases/tag/v0.3.1) | 首个 DSHX 品牌版：新图标/关于页、GitHub Issues 替代 QQ、DSHX 更新源 |
| 0.3.2 | 362 | [v0.3.2](https://github.com/ljw02012/DSHX/releases/tag/v0.3.2) | 独立包名 `com.dshx.android`；登录桥接；首轮 MD3 Expressive |
| 0.3.3 | 363 | [v0.3.3](https://github.com/ljw02012/DSHX/releases/tag/v0.3.3) | 原生桥接登录兜底；新 DSHX 启动动画；无障碍标题去旧名；关于页移除 QQ |
| 0.3.4 | 364 | [v0.3.4](https://github.com/ljw02012/DSHX/releases/tag/v0.3.4) | 删除第三方 `dsh-web-mobile`；自写轻量 `dshx-mobile`；关于页作者 aaa67；启动徽标 |
| 0.3.5 | 365 | [v0.3.5](https://github.com/ljw02012/DSHX/releases/tag/v0.3.5) | 极光玻璃实验、插件文案 DSHA→DSHX、修复关于页 QQ 覆盖、移动插件手势与性能 |
| 0.3.6 | 366 | [v0.3.6](https://github.com/ljw02012/DSHX/releases/tag/v0.3.6) | 回到**细化 Material 3**；DSHX 导航顺序、M3 底部弹层、双列设置磁贴；`dshx-mobile` 0.2.0 |

完整每次更新见 [CHANGELOG.md](CHANGELOG.md) 与 `docs/releases/buildNNN-changes.*.md`。

## DSHX 相对 DSHA 改了什么

DSHX 沿用 DSHA 的 Android 打包、proot/proroot 运行时、离线 Ubuntu rootfs 流水线与 DSH 插件宿主 —— 这些属于 **上游 DSHA 的工作**，已在 [UPSTREAM.md](UPSTREAM.md) 署名。DSHX 自己的改动：

- **品牌与身份**：应用名 `DSHX`、独立图标与启动页、独立包名 `com.dshx.android`；关于页重写并显示作者 **aaa67**；移除 QQ 群、DSHA 赞助商内容和 DSHA 官网链接。
- **细化 Material 3 UI**：扁平 M3 Top App Bar + DSHX 头像、标准全宽带标签 Material 3 NavigationBar、24dp 圆角 + 1dp 描边的 tonal 卡片、M3 底部弹层快捷操作、双列设置磁贴控制中心、M3 对话框和输入框；去掉极光渐变与玻璃模糊。
- **DSHX 菜单逻辑**：底部导航顺序改为 **工作台(启动) → 插件 → 终端 → 设置**；顶栏「+」改为按「工作台 / DSHX」分组的 Material 3 底部弹层；设置六个模块改为双列磁贴控制中心，不再使用 DSHA 纵向列表。
- **自写移动插件**：移除 DSHA 内置的第三方 `dsh-web-mobile`（约 847KB 客户端 + 服务端路由），替换为 DSHX 自写 **`dshx-mobile` 0.2.0**：Material 3 抽屉/输入卡/头部/右侧面板、侧缘滑动抽屉、`visualViewport` 键盘避让、Lexical 回车换行、附件按钮、passive 监听和找到 AppFrame 后自动断开的 MutationObserver。独立仓库：[dsh-plugin-dshx-mobile](https://github.com/ljw02012/dsh-plugin-dshx-mobile)。
- **插件文案清理**：内置插件描述里的 `DSHA …` 改为 `DSHX …`；两个内部 Cordis 行 id 改为 `dshx-*`；保留协议常量与 `/root/dsha-*` 兼容目录，保证升级和旧 profile 可用。
- **登录与关于页修复**：OAuth 弹窗经原生桥接到系统浏览器；关于对话框不再出现 QQ 交流群（改为「反馈与问题 / Issues & feedback」）；显示作者 aaa67。
- **启动与效率**：启动页最短展示 800→520ms、退场 450→280ms、入场错峰缩短；启动更新检查延后到 20s；移动插件不使用轮询和长期子树观察器。

## 安装

1. 打开 [Releases](https://github.com/ljw02012/DSHX/releases)，下载 `DSHX-…-signed-local-test.apk` 及对应 `.sha256`。
2. 校验 SHA-256。APK 使用上面的**本地测试证书**签名，不能覆盖上游证书签名的官方 DSHA 安装。
3. 仅支持 Android 11+ / arm64；首次启动会解压并校验内置 Ubuntu 环境，随后后台启动 Web 服务。
4. 同样使用 `com.dshx.android` 的 build362 及以后版本可以互相覆盖安装并保留应用数据；与其他包名并存时数据与授权不会继承。

## 从源码构建

仓库包含 Android Gradle 工程、工具与检查门禁。较大的固定运行时/rootfs 资产（`dsh-runtime.bin`、`offline-rootfs.bin`、`ubuntu-tools.bin`、pnpm/python/adb/gh 归档）按 `.gitignore` 不进入 git，构建前需恢复到 `app/src/main/assets`。详见 [BUILD.md](BUILD.md)、[AGENTS.md](AGENTS.md) 与 [docs/fixed-build-inputs.md](docs/fixed-build-inputs.md)。

## 仓库结构

- `app/` — Android 应用源码（Java/XML）、启动页、Material 3 外壳、运行时安装器与内置插件
- `app/src/main/assets/builtin-plugins/dshx-mobile/` — DSHX 自写移动端 Web UI 插件（同时独立发布）
- `tools/` — 构建门禁、运行时/资产描述符生成器与发布检查
- `docs/releases/` — 每个 build 的十语种更新说明
- `ci/` — 发布身份与输入锁
- `CHANGELOG.md` — 构建历史
- `UPSTREAM.md` — DSHA fork/署名与差异说明

## 署名与许可

- **DSHA** — 本仓库 fork 的 Android 启动器项目：<https://github.com/DSH-APP/DSHA>
- **DSHA 原作者** — [@qiannianhuanxiang](https://github.com/qiannianhuanxiang) 与 DSHA 贡献者
- **DeepSeek Harness** — <https://github.com/deepseek-ai/deepseek-harness>
- **DSHX 改动** — 作者 **aaa67**，2026
- 许可：**MIT**（见 [LICENSE](LICENSE)）；随包第三方声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
