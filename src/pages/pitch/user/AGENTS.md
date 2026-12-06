# User（模块内登录）

本模块登录态仅属于当前业务包，与其他模块互相独立。

- **路演/GCC**：仅 **TronLink 区块链登录**（`WalletLoginModal`），无手机号验证码
- 登录弹窗由 `@/components/login/ModuleLoginHost` 挂载
- 打开入口：`toLoginPage()` / `openModuleLoginModal()` / 需登录路由拦截
