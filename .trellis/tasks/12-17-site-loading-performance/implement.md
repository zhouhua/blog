# 执行和验证

1. 对原版本执行生产构建，记录四个页面的网络请求。
2. 检查 pnpm outdated，按已有兼容范围升级并验证 pnpm install --frozen-lockfile。
3. 修改共享布局、搜索入口、图片和字体加载，检查 Astro 切页生命周期。
4. 运行 pnpm lint、pnpm test、pnpm build 和响应式布局检查。
5. 使用浏览器复测冷加载、慢导航、取消、减少动态效果、搜索、正文和 404，记录结果与限制。
6. 在 www.zhouhua.site 记录版本、冷加载和首屏指标。用 Git 暂存区导出副本复核安装、lint、测试和 Vercel 构建。
7. 推送到 main，等待 Vercel 的 Production 状态成功和域名切换。复测四个页面，核对功能与 CI 状态。
