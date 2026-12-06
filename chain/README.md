# GCC 链上工程（Tron · 合约 API）

GCC 链上工程位于 **`uniapp-gcc-app/chain`**（原根目录 `web3-trx/` 已合并并删除），与前端 **pnpm** 解耦：链上用 **npm** + 本地 **solc** / TronWeb 部署。

| 路径 | 说明 |
|------|------|
| `contracts/` | GCC、MockUSDT、GCCExchange |
| `scripts/` | `deploy-tronweb.mjs`、`sync-deploy-env.js`（同步地址到前端 env） |
| `docs/` | **`执行.md`**、**`白皮书.md`**（GCC 规格唯一正文，请只在此目录编辑） |
| `apps/` | 可选开发原型（dapp / portal-api），**产品 UI 在 `../src/pages/gcc`** |

```powershell
cd chain
npm install
npm run deploy:shasta   # 或 deploy:local（需 Quickstart）
node scripts/sync-deploy-env.js   # 写入 ../env/.env.development.local 中的 VITE_GCC_*（若脚本已扩展）
```

**uniapp-gcc-app** 根目录继续 `pnpm dev`；合约脚本仅在 `chain/` 下执行。
