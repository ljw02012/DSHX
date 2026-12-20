# DSHA 0.3.0-20261216.0755-dsh0.3.0-rc.2 / build359

- 升级内置 DSH：从 0.2.2-rc.1 升级到 0.3.0-rc.2；61 个 active 运行时补丁与 specialized 补丁按 rc.2 重新锚定，host manifest 255 项。
- 固定 Node 运行时：锁定 Node 24.22.3，补齐 Node 运行时门禁、安装布局、准备戳与 APK 源字节摘要门禁。
- rc.2 适配：桥接鉴权、WebServer 准入、任务通知、status-overlay、launch-target、fs-search-scope、conversation-stop、profile-settings、RuntimeTrial 等；内置插件与 mcp-version-negotiation 适配；新增 user-only skill approval 补丁。
- 修复首次准备环境的 LAN 设置写回契约：`RuntimeTools` 只识别当前内置 `0.3.0-rc.2`，要求契约中的 5 个锚点；`DshVersionPolicy` 补上 rc.2，避免首次安装准备阶段因版本/锚点不匹配报 `LAN_SETTINGS_VERSION`。
- **未验证 / 未验收，本地测试签名预发布**：真实 rc.2 运行时归档与测试夹具、跨版本数据兼容和旧版 recovery 仍未全部验证；已在本地完成 APK 构建（`verifyWebLanguages` 因 4 种语言缺 rc.2 文案跳过），真机验收仍待完成。本包不是官方发布，也未通过完整验收。
