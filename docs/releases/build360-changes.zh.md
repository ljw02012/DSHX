# DSHA 0.3.0-20261220.1043-dsh0.3.0-rc.4 / build360

- 内置 DSH 从 `0.3.0-rc.2` 升级到 `0.3.0-rc.4`：`tools/dsh-runtime` 全部 131 个依赖与 `package-lock.json` 同步；61 个活动运行时补丁与专用补丁的版本锁、`packageIntegrity` 按 rc.4 更新，重新生成 `dsh-runtime.bin`（207,711,884 B，SHA-256 `4c6f3fe4…`）。
- 版本契约同步：`Constants.DSH_VERSION`、`DshVersionPolicy`（rc.4 排第 5 档）、`RuntimeTools` 的 LAN 设置契约、`lan-settings-upstream-contract.json`、`runtime-descriptor.json`（dataRead 增加 rc.2，runtimeId `5c0879c4…`）与 `managed-package-proofs.json`。
- 数据兼容：rc.2 与 rc.4 的存储、会话与设置核心读模块按代码字节比对一致，只声明 `dsh-0.3.0-rc.2` 的前向读取；未声明更早版本或回滚边。
- 版本与文档：`versionCode 360` / `0.3.0-20261220.1043-dsh0.3.0-rc.4`，README、BUILD、AGENTS、CHANGELOG 与十语种说明同步。
- **未验证 / 未验收**：本机已完成 Linux arm64 运行时归档、受管证明与描述符校验；Gradle/JUnit、完整 host 测试、真机覆盖升级与旧版恢复未运行。既有 `fixed-inputs-20261105e` 大包仍是旧运行时，CI 发布前需按新 `dsh-runtime.bin` 重建并上传固定输入包。
- **本地构建**：已在本机完成 Gradle `assembleStandardRelease` 未签名构建，并用本地测试证书完成 v1/v2/v3 签名、16KB zipalign 与 APK 资产校验（包名 `dsh.android.client` / versionCode 360）；真机覆盖升级与完整单测仍未运行。
