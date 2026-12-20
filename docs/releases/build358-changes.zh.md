# DSHA 0.3.0-20261215.1900-dsh0.3.0-rc.2 / build358

- 升级内置 DSH：从 0.2.2-rc.1 升级到 0.3.0-rc.2；61 个 active 运行时补丁与 specialized 补丁按 rc.2 重新锚定，host manifest 255 项。
- 固定 Node 运行时：锁定 Node 24.22.3，补齐 Node 运行时门禁、安装布局、准备戳与 APK 源字节摘要门禁。
- rc.2 适配：桥接鉴权、WebServer 准入、任务通知、status-overlay、launch-target、fs-search-scope、conversation-stop、profile-settings、RuntimeTrial 等；内置插件与 mcp-version-negotiation 适配；新增 user-only skill approval 补丁。
- **未验证 / 未验收**：尚未完成真实 rc.2 运行时归档与测试夹具全量验证，未执行 Android / 真机 / APK 构建，Schedule / SQLite 跨版本数据兼容与旧版 recovery 未验证；本版本尚未发布，也未通过完整验收。
