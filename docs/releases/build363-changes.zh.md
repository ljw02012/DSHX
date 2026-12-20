# DSHX 0.3.3-20261220.1409-dsh0.3.0-rc.4 / build363

- 登录修复加强：原生 OAuth 补丁生成的延迟弹窗现在优先调用 `window.DshxNativeBridge.openExternal(url)`，直接经 WebView 原生消息桥拉起系统浏览器，不再依赖 `window.location.assign` 是否被 WebView 拦截；同时 WebView 对任何非本地主框架 http/https 导航都直接交给系统浏览器。复制链接继续走原生剪贴板并提示“已复制”。
- 启动动画与速度：启动页改为 DSHX 专属 MD3 Expressive 开场（新图标弹性放大、粗体 DSHX 字标与标语、光晕渐显），去掉旧 HARNESS 描线动画；最短展示时间由 1200ms 降到 800ms、退场动画由 600ms 缩短到 450ms，开场元素错峰更快。
- 关于页清理：彻底移除 QQ 群常量、打开 QQ 群方法和 `about_qq` 布局/绑定，只保留 GitHub 仓库与问题反馈入口。
- 运行效率：继续在冷安装/维护期间跳过启动更新检查；新版本沿用同一包名 `com.dshx.android` 与测试证书，可直接覆盖 build362 安装并保留数据，不会触发跨包名的全新安装。
- 版本：versionCode 363 / `0.3.3-20261220.1409-dsh0.3.0-rc.4`。**未验证 / 未验收**：真机登录授权回跳与完整单测未运行；本地测试证书签名非官方发布。
