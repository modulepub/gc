# uniapp-gcc-app（人类社区 / GCC）

区块链 GCC 独立 uni-app：**社区项目 + 链上转账/兑换 + 服务公司 + 担保公司 + 治理投票**。

**零后台依赖**：不调用 tg-boot（`/cus/*`、`/pub/*` 一律不用）。业务数据来自链上合约，
身份来自 TronLink 钱包，登录态只是本地会话。

- 业务页面：`src/pages/gcc`
- 首页：`pages/gcc/index`（社区项目列表）
- 开发端口：`9106`
- 合约工程：`chain/`（部署脚本、地址同步）
- 安装依赖后执行 `pnpm dev`

## 本地链（三件套）

```powershell
# 1. 链节点：Quickstart 容器映射到 19090
docker start tron-gcc-19090
# 2. 兼容代理：9090 → 19090（改写过 /wallet/getblock，TronLink 签名必查）
node chain/scripts/local-tron-proxy.mjs
# 3. 文档事件中继：8788
node chain/scripts/local-event-relay.mjs
```

> **TronLink 签名失败（Invalid transaction provided）先查代理**：钱包在弹签名窗前会 POST
> `/wallet/getblock` 与 `/walletsolidity/getblock`，Quickstart 原生对这两个 path 返回 405，
> 钱包把失败收成 “Invalid transaction provided” 且不弹窗。`local-tron-proxy.mjs` 负责把这两个
> path 改写成 `getnowblock` / `getblockbyid` / `getblockbynum`；**改完必须重启代理**。
> 页面「公共统计」底部会自检并红字提示。

前端 `.env.development.local` 指向 `http://127.0.0.1:9090`。

### 容器起不来 / 不出块

- `docker start` 后 java-tron 直接 `ConfigException$Parse: unbalanced close brace`：镜像里的
  `/tron/pre-approve.sh` 每次启动都无条件多写一个 `}`。已改成按 `{`/`}` 数量差补齐；**重建容器后要重打一次**。
- 容器停机超过几天再起，witness 要追几十万个 slot，单次产块超过 java-tron 固定的 2s 预算，
  产出→erase 死循环，head 不动：`docker logs` 会一直刷 `Waiting for sync...`、接口 `/wallet/getnowblock` 超时。
  **这种容器救不回来，直接重建链并重新部署**（2026-12-06 实测走通）：

  ```powershell
  # 1. 重建容器（原来的容器没有数据卷，删掉即全新链）
  docker rm -f tron-gcc-19090
  docker run -d --name tron-gcc-19090 -p 127.0.0.1:19090:9090 docker.1ms.run/trontools/quickstart:latest
  # 2. 等 ~30s，docker logs 出现 10 个账户各 10000 TRX、10 个私钥；再确认 getnowblock 返回 200
  # 3. 装链上依赖（chain/node_modules 不存在时）
  cd chain; npm ci
  # 4. 给部署账号充值（关键！新链上没有它）
  #    deploy 脚本默认私钥 da146374a75310b996da099ea1481ce8e340dc6b33a7a4a213aa815a479e9e
  #    对应地址 TWw8yYx8pKgRGZD3ruSzoFPsvPGJitKajD，不充值会报 contract validate error : account not exists
  #    从 docker logs 里取任一 quickstart 账户私钥，用 tronweb sendTransaction 转 5000+ TRX 过去
  # 5. 部署 + 同步地址
  node scripts/deploy-tronweb.mjs development
  $env:TRON_PRIVATE_KEY='da146374a75310b996da099ea1481ce8e340dc6b33a7a4a213aa815a479e9e'
  node scripts/deploy-catalog.mjs; node scripts/deploy-ledger.mjs; node scripts/deploy-document.mjs
  node scripts/sync-deploy-env.js
  # 6. 重启前端 dev server（vite 只在启动时读 env）与 8788 中继（启动时读 addresses-latest.json）
  ```

  `chain/deployments/addresses-*.json` 是部署生成物，不入库；丢了按上面重部署即可，别把地址写死在代码里。
- 旧的 `docs/复盘.md` 已不存在（`chain/docs` 只有 `执行.md`、`白皮书.md`），需要背景看这两份。

## 约定

- H5 使用 history 路由；无原生 TabBar。
- **顶栏只有 项目 / 服务 / 担保 / 投票 / 我的**：原「转账」面板已撤，公共统计并到项目页顶部；
  股本池捐赠改成「股本池/已借用」格子里的「捐赠」按钮，点开是收款地址/二维码弹窗（复制地址、捐赠、捐赠排行榜），
  再点「捐赠」才进金额表单。发起项目入口在「我的」（项目列表原来的「刷新」按钮改叫「查询」，仍然是重新读链上目录）。
  `?panel=chain` 这类旧链接统一退回项目页。
- **顶栏「服务」「担保」按链上身份显示**：服务公司 = 兑换合约 `proxy` 等于当前钱包；担保公司 = `isGuarantor(当前钱包)`。
  两个都不是的地址看不到这两个菜单，带 `?panel=proxy|guarantor` 进首页也会退回项目页；身份读不到时同样按「不是」处理。
  身份读在 `composables/useGccCompanyRole.ts`，两个公司面板里不再有「申请」按钮，担保申请入口在「我的」面板。
  `setProxy` 会失败，服务公司地址不能自助申请或更换（「我的」里只解释规则并显示当前地址）。
- **公共统计只留可核对的口径**：股本池/已借用、GCC 净值（合约 `quote`）、担保总额、库存/流通、可质押/已质押/剩余、
  积分池、「历史分红」。公价卖单/买单、投票总次数、财务报表上传次数已从面板撤掉，别再按老截图加回来。
  「历史分红」点开是财务报表与资金走向：账单读本机 `uni.getStorageSync('gcc_dividend_statements_v1')`，
  资金走向按每笔 1/3 进股本池（本土货币的三分之一随后记成特殊借出）、2/3 分红折算，链上 `totalHistoricalDividends` 只做对照。
- 链上读写统一走 `src/pages/gcc/composables/gccExchangeTrade.ts`，合约地址在 `src/pages/gcc/constants/*`。
- **分红账户只有两个动作**：卡片只显示「未提现合计」= 在线待提现（链上 `pending`）+ 本地未确认收款；
  「在线提现」把链上待提现领到钱包，「本地收款确认」是线下现金结算的一次性确认（写本机 `gcc_native_confirm_v1`，不动链上余额）；
  点卡片是收支明细弹窗（每条带在线/本地类型），列表里不再放逐笔确认按钮。原 `pages/gcc/dividend` 页已删，明细只在弹窗里。
- **币种按环境区分**：开发/测试链用部署出来的 `MockUSDT`（测试币，可 mint）；生产用主网正式 USDT
  （地址只在 `env/.env.production` 的 `VITE_TRON_MAINNET_USDT` 配置）。两套地址互不影响。
- **写操作只走钱包**：交易由钱包节点组装、TronLink 弹窗签名、钱包广播；代码里没有任何本地私钥代签路径。
- **公司名称写死在合约里**：`GccProjectCatalog` 构造函数接收 `proxyName`（服务公司）/ `guarantorName`（担保公司），
  合约没有 setter，前端也不提供编辑入口（不要再加「改名」功能）。部署时用
  `PROXY_COMPANY_NAME` / `GUARANTOR_COMPANY_NAME` 环境变量传给 `scripts/publish-projects.mjs`。
- 不要把 tg-boot 接口（`src/http`、`api/pm*`、手机号/短信登录）加回来。
- **积分与创业成功的新口径还没上链**：白皮书 2026-11-15 起——积分改名 **GCC积分**（1 GCC积分 = 1 GCC，按机制定价折 USDT，
  不再锚定黄金），由销售系统按「每单净利润 ÷ 当时机制定价」派发，依据财务报表明细登记的来源账户；创业成功改为
  按机制定价把外面的 GCC 全部兑回 USDT、GCC 回库存，再按同一价值充 GCC积分。合约（`GCCExchange` + `GccLedger`）
  仍是「按持有赠送 + 金价积分」，差距见 `chain/docs/执行.md` 7.0 的待对齐行；动合约前先读那条。
