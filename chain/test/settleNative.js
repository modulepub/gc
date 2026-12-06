const { expect } = require("chai");
const { ethers } = require("hardhat");

const ONE = 1_000_000n;
const DAY = 24n * 60n * 60n;

async function increase(seconds) {
  await ethers.provider.send("evm_increaseTime", [Number(seconds)]);
  await ethers.provider.send("evm_mine", []);
}

async function now() {
  const block = await ethers.provider.getBlock("latest");
  return BigInt(block.timestamp);
}

async function deploy() {
  const [founder, alice] = await ethers.getSigners();
  const supply = 200_000_000n * ONE;
  const gcc = await (await ethers.getContractFactory("GCC")).deploy(supply);
  const usdt = await (await ethers.getContractFactory("MockUSDT")).deploy();
  const Ex = await ethers.getContractFactory("GCCExchange");
  const impl = await Ex.deploy();
  const admin = await (await ethers.getContractFactory("ProxyAdmin")).deploy(founder.address);
  const proxy = await (await ethers.getContractFactory("ExchangeProxy")).deploy(
    await impl.getAddress(),
    await admin.getAddress(),
    await gcc.getAddress(),
    await usdt.getAddress(),
    founder.address
  );
  const ex = Ex.attach(await proxy.getAddress());
  await gcc.transfer(await proxy.getAddress(), supply);
  return { founder, alice, gcc, usdt, ex, proxy, admin, impl };
}

async function expectRevert(promise, reason) {
  try {
    await promise;
  } catch (error) {
    expect(String(error.message)).to.include(reason);
    return;
  }
  throw new Error(`expected revert ${reason}`);
}

describe("线上结算与本土货币结算", function () {
  it("contribute 把三分之一留在股本池，其余记入可领取", async function () {
    const { founder, alice, gcc, usdt, ex } = await deploy();
    await usdt.mint(alice.address, 100n * ONE);
    await usdt.connect(alice).approve(await ex.getAddress(), ethers.MaxUint256);
    await ex.connect(alice).deposit(100n * ONE);
    await ex.connect(founder).requestEquityWithdraw(80n * ONE);
    await increase(7n * DAY);
    await ex.executeEquityWithdraw(1);
    await gcc.connect(alice).approve(await ex.getAddress(), ethers.MaxUint256);
    const unlock = (await now()) + 30n * DAY;
    const periodStart = await now();
    await ex.connect(alice).stake(1n * ONE, unlock, 0);
    await increase(100n);
    const periodEnd = await now();

    const poolBefore = await ex.equityPool();
    await usdt.mint(founder.address, 300n * ONE);
    await usdt.connect(founder).approve(await ex.getAddress(), ethers.MaxUint256);
    await ex.connect(founder).contribute(300n * ONE, periodStart, periodEnd, 0);

    expect(await ex.equityPool()).to.equal(poolBefore + 100n * ONE);
    expect(await ex.claimableUsdt(alice.address)).to.equal(200n * ONE);
    expect((await ex.quote()) > ONE).to.equal(true);
  });

  it("settleNative 先抬价，再记成已领取完成的本地结算借出，不花真实 USDT", async function () {
    const { founder, alice, gcc, usdt, ex } = await deploy();
    await usdt.mint(alice.address, 100n * ONE);
    await usdt.connect(alice).approve(await ex.getAddress(), ethers.MaxUint256);
    await ex.connect(alice).deposit(100n * ONE);
    await gcc.connect(alice).approve(await ex.getAddress(), ethers.MaxUint256);

    await ex.connect(founder).requestEquityWithdraw(80n * ONE);
    await increase(7n * DAY);
    await ex.executeEquityWithdraw(1);
    expect(await ex.equityPool()).to.equal(20n * ONE);

    await ex.connect(alice).placePublicSell(100n * ONE);
    expect(await ex.orderIdSeq()).to.equal(1n);

    const poolBefore = await ex.equityPool();
    const quoteBefore = await ex.quote();
    const usdtBefore = await usdt.balanceOf(await ex.getAddress());
    const start = await now();
    await expectRevert(
      ex.connect(alice).settleNative(300n * ONE, start, start + 1n),
      "proxy"
    );

    await ex.connect(founder).settleNative(300n * ONE, start, start + 1n);

    expect(await ex.equityPool()).to.equal(poolBefore);
    expect(await usdt.balanceOf(await ex.getAddress())).to.equal(usdtBefore);
    expect(await ex.claimableUsdt(alice.address)).to.equal(0n);
    expect(await ex.orderIdSeq()).to.equal(1n);
    const borrow = await ex.localBorrows(1);
    expect(borrow.amount).to.equal(100n * ONE);
    expect(borrow.claimed).to.equal(true);
    expect(await ex.localBorrowSeq()).to.equal(1n);
    expect((await ex.quote()) > quoteBefore).to.equal(true);
  });
});
