# Pitch（GCC 端共用壳与项目列表）

> 2026-10-29 起本模块收敛为「链上只读 + 本地钱包登录」，不再依赖 tg-boot。

## 保留内容

```
src/pages/pitch/
├── index.vue                        # 旧入口，重定向到 /pages/gcc/index
├── components/
│   ├── PitchShell.vue               # 页面外壳（顶栏 + 内容）
│   ├── PitchUserBar.vue             # 右上角钱包/登录（无后台请求）
│   ├── PitchCommunityProjects.vue   # 社区项目列表（链上目录 + 质押量）
│   └── PitchBackdrop / PitchLegalFooter / PitchTopBrand / PitchFormModal
├── composables/usePitchVoteBadge.ts # 占位，恒为 0（不再查待投票）
├── constants/content.ts             # 品牌与页脚文案
├── styles/pitch-theme.scss          # 暗色主题变量
└── user/store/{token,user,loginModal}.ts  # 本地钱包会话与用户信息
```

## 身份与登录

- 仅 **TronLink 钱包登录**：连接 + 本地签名 → 本地 token（7 天），不发请求。
- 顶栏显示钱包地址；不再有「账户编码 / 用户资料」等后台字段。
- 退出登录只清本地会话。

## 已删除（不要恢复）

项目树详情、我的、待投票、创建/表单、流水、票据转让、名片、白皮书、任务中心，
以及 `api/pm*.ts`、`api/project.ts`、`api/task.ts` 等后台接口层。
这些能力如需要，应在链上实现。
