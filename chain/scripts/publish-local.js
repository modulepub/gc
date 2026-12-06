/**
 * 把 GCC、MockUSDT、GCCExchange 发到本机 Hardhat 节点，并走一遍线上结算和本土货币结算。
 * 先另开进程：npx hardhat node
 * 再：npx hardhat run scripts/publish-local.js --network localhost
 */
const fs = require("fs");
const path = require("path");
const { ethers, network } = require("hardhat");

const ONE = 1_000_000n;
const DAY = 24n * 60n * 60n;

async function increase(seconds) {
  await network.provider.send("evm_increaseTime", [Number(seconds)]);
  await network.provider.send("evm_mine", []);
}

async function now() {
  const block = await ethers.provider.getBlock("latest");
  return BigInt(block.timestamp);
}

async function main() {
  const [founder, alice] = await ethers.getSigners();
  const supply = 200_000_000n * ONE;
  const gcc = await (await ethers.getContractFactory("GCC")).deploy(supply);
  const usdt = await (await ethers.getContractFactory("MockUSDT")).deploy();
  const ex = await (await ethers.getContractFactory("GCCExchange")).deploy(
    await gcc.getAddress(),
    await usdt.getAddress(),
    founder.address
  );
  await gcc.transfer(await ex.getAddress(), supply);

  await usdt.mint(alice.address, 100n * ONE);
  await usdt.connect(alice).approve(await ex.getAddress(), ethers.MaxUint256);
  await ex.connect(alice).deposit(100n * ONE);
  await ex.connect(founder).requestEquityWithdraw(80n * ONE);
  await increase(7n * DAY);
  await ex.executeEquityWithdraw(1);

  await gcc.connect(alice).approve(await ex.getAddress(), ethers.MaxUint256);
  const unlock = (await now()) + 30n * DAY;
  const periodStart = await now();
  await ex.connect(alice).stake(1n * ONE, unlock);
  await increase(100n);
  const periodEnd = await now();
  const poolBeforeContribute = await ex.equityPool();
  await usdt.mint(founder.address, 300n * ONE);
  await usdt.connect(founder).approve(await ex.getAddress(), ethers.MaxUint256);
  await ex.connect(founder).contribute(300n * ONE, periodStart, periodEnd);
  const poolAfterContribute = await ex.equityPool();
  const claimable = await ex.claimableUsdt(alice.address);
  if (poolAfterContribute !== poolBeforeContribute + 100n * ONE)
    throw new Error(`线上结算后股本池应为 ${poolBeforeContribute + 100n * ONE}，实际 ${poolAfterContribute}`);
  if (claimable !== 200n * ONE)
    throw new Error(`可领取应为 200，实际 ${claimable}`);

  const quoteBefore = await ex.quote();
  const poolBeforeNative = await ex.equityPool();
  const usdtBefore = await usdt.balanceOf(await ex.getAddress());
  const nativeStart = await now();
  await ex.connect(founder).settleNative(300n * ONE, nativeStart, nativeStart + 1n);
  const poolAfterNative = await ex.equityPool();
  const usdtAfter = await usdt.balanceOf(await ex.getAddress());
  const quoteAfter = await ex.quote();
  const borrow = await ex.localBorrows(1);
  if (poolAfterNative !== poolBeforeNative)
    throw new Error("本土货币结算改变了可兑付股本池");
  if (usdtAfter !== usdtBefore)
    throw new Error("本土货币结算转走了真实 USDT");
  if (borrow.amount !== 100n * ONE || borrow.claimed !== true)
    throw new Error("特殊借出没有记成已领取完成");
  if (quoteAfter <= quoteBefore)
    throw new Error("丰盈进池没有抬升报价");

  const out = {
    network: network.name,
    rpc: "http://127.0.0.1:8545",
    deployedAt: new Date().toISOString(),
    gcc: await gcc.getAddress(),
    usdt: await usdt.getAddress(),
    exchange: await ex.getAddress(),
    founder: founder.address,
    checks: {
      contributeEquityKept: poolAfterContribute.toString(),
      claimable: claimable.toString(),
      nativePool: poolAfterNative.toString(),
      nativeBorrow: borrow.amount.toString(),
      quoteBefore: quoteBefore.toString(),
      quoteAfter: quoteAfter.toString(),
    },
  };
  const dir = path.join(__dirname, "..", "deployments");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "addresses-localhost.json"), JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
