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
  const [founder, alice, bob] = await ethers.getSigners();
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
  return { founder, alice, bob, gcc, usdt, ex, proxy, admin, impl };
}

async function approveGcc(gcc, ex, user) {
  await gcc.connect(user).approve(await ex.getAddress(), ethers.MaxUint256);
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
async function mintUsdt(usdt, ex, user, amount) {
  await usdt.mint(user.address, amount);
  await usdt.connect(user).approve(await ex.getAddress(), ethers.MaxUint256);
}

async function deposit(ex, usdt, user, amount) {
  await mintUsdt(usdt, ex, user, amount);
  await ex.connect(user).deposit(amount);
}

describe("GCCExchange order book", function () {
  it("pays a full redeem immediately and hangs the rest when the pool cannot cover it", async function () {
    const { founder, alice, bob, gcc, usdt, ex } = await deploy();
    await deposit(ex, usdt, alice, 100n * ONE);
    await gcc.connect(alice).transfer(bob.address, 40n * ONE);
    await approveGcc(gcc, ex, alice);
    await approveGcc(gcc, ex, bob);

    await ex.connect(founder).requestEquityWithdraw(60n * ONE);
    await increase(7n * DAY);
    await ex.executeEquityWithdraw(1);
    expect(await ex.equityPool()).to.equal(40n * ONE);

    await ex.connect(bob).redeem(40n * ONE);
    expect(await ex.orderIdSeq()).to.equal(0n);
    expect(await ex.equityPool()).to.equal(0n);
    expect(await usdt.balanceOf(bob.address)).to.equal(40n * ONE);
    expect(await gcc.balanceOf(bob.address)).to.equal(0n);

    const aliceGcc = await gcc.balanceOf(alice.address);
    await ex.connect(alice).redeem(20n * ONE);
    expect(await gcc.balanceOf(alice.address)).to.equal(aliceGcc - 20n * ONE);
    expect(await ex.orderIdSeq()).to.equal(1n);
    expect(await ex.equityPool()).to.equal(0n);
    const hung = await ex.sellOrders(1);
    expect(hung.active).to.equal(true);
    expect(hung.amount).to.equal(20n * ONE);
    expect(hung.seller).to.equal(alice.address);
    expect(await usdt.balanceOf(alice.address)).to.equal(0n);

    await ex.connect(alice).placePublicSell(10n * ONE);
    expect(await gcc.balanceOf(alice.address)).to.equal(aliceGcc - 30n * ONE);
    expect(await ex.orderIdSeq()).to.equal(2n);
    expect(await ex.equityPool()).to.equal(0n);
  });

  it("refuses a hung sell that would not cover the settlement fee", async function () {
    const { alice, gcc, usdt, ex } = await deploy();
    await deposit(ex, usdt, alice, 10n * ONE);
    await approveGcc(gcc, ex, alice);
    const before = await gcc.balanceOf(alice.address);
    await expectRevert(ex.connect(alice).placePublicSell(1n), "低于手续费");
    await expectRevert(ex.connect(alice).placePublicSell(60000n), "低于手续费");
    expect(await ex.orderIdSeq()).to.equal(0n);
    expect(await gcc.balanceOf(alice.address)).to.equal(before);

    await ex.connect(alice).placePublicSell(60001n);
    expect(await ex.orderIdSeq()).to.equal(1n);
    const hung = await ex.sellOrders(1);
    expect(hung.active).to.equal(true);
    expect(hung.amount).to.equal(60001n);
  });

  it("returns locked GCC or USDT when the owner cancels a hung order", async function () {
    const { alice, bob, gcc, usdt, ex } = await deploy();
    const supply = 200_000_000n * ONE;
    await deposit(ex, usdt, alice, 10n * ONE);
    await approveGcc(gcc, ex, alice);
    await ex.connect(alice).placePublicSell(60001n);
    const gccBefore = await gcc.balanceOf(alice.address);
    await expectRevert(ex.connect(bob).cancelOrder(1), "owner");
    await ex.connect(alice).cancelOrder(1);
    expect((await ex.sellOrders(1)).active).to.equal(false);
    expect(await gcc.balanceOf(alice.address)).to.equal(gccBefore + 60001n);

    await deposit(ex, usdt, alice, supply - 13n * ONE);
    await mintUsdt(usdt, ex, alice, 10n * ONE);
    const usdtBefore = await usdt.balanceOf(alice.address);
    await ex.connect(alice).placePublicBuy(10n * ONE);
    expect((await ex.buyOrders(1)).active).to.equal(true);
    await ex.connect(alice).cancelBuy(1);
    expect((await ex.buyOrders(1)).active).to.equal(false);
    expect(await usdt.balanceOf(alice.address)).to.equal(usdtBefore);
  });

  it("buys the whole amount from inventory or refuses", async function () {
    const { alice, usdt, ex } = await deploy();
    const supply = 200_000_000n * ONE;
    await deposit(ex, usdt, alice, supply - 3n * ONE);
    expect(await ex.inventory()).to.equal(3n * ONE);

    await mintUsdt(usdt, ex, alice, 10n * ONE);
    await ex.connect(alice).placePublicBuy(10n * ONE);
    expect(await ex.buyIdSeq()).to.equal(1n);
    expect(await ex.inventory()).to.equal(3n * ONE);
    const hung = await ex.buyOrders(1);
    expect(hung.active).to.equal(true);
    expect(hung.usdtLocked).to.equal(10n * ONE);

    await mintUsdt(usdt, ex, alice, 3n * ONE);
    await ex.connect(alice).placePublicBuy(3n * ONE);
    expect(await ex.buyIdSeq()).to.equal(1n);
    expect(await ex.inventory()).to.equal(0n);
    expect(await ex.equityPool()).to.equal(supply);
    expect(await gccOf(ex, alice)).to.equal(supply);
  });

  it("rejects proxy changes", async function () {
    const { founder, alice, bob, usdt, ex } = await deploy();
    await deposit(ex, usdt, alice, 30n * ONE);
    await expectRevert(ex.connect(founder).setProxy(bob.address), "fixed");
    expect(await ex.proxy()).to.equal(founder.address);
  });

  it("hangs a public sell the pool cannot pay", async function () {
    const { founder, alice, gcc, usdt, ex } = await deploy();
    await deposit(ex, usdt, alice, 100n * ONE);
    await ex.connect(founder).requestEquityWithdraw(100n * ONE);
    await increase(7n * DAY);
    await ex.executeEquityWithdraw(1);
    await approveGcc(gcc, ex, alice);

    await ex.connect(alice).placePublicSell(10n * ONE);
    expect(await ex.orderIdSeq()).to.equal(1n);
    expect(await ex.equityPool()).to.equal(0n);
    expect(await gcc.balanceOf(alice.address)).to.equal(90n * ONE);
    expect(await ex.hasStalePublicOrder()).to.equal(false);
  });

  it("does not treat a wallet balance as a one-year public order", async function () {
    const { alice, gcc, usdt, ex } = await deploy();
    await deposit(ex, usdt, alice, 10n * ONE);
    await approveGcc(gcc, ex, alice);
    await increase(366n * DAY);
    expect(await ex.hasStalePublicOrder()).to.equal(false);
    await expectRevert(ex.connect(alice).proposeBankruptcy(), "condition");
    expect(await gcc.balanceOf(alice.address)).to.equal(10n * ONE);
  });

  it("requires votes once someone can vote, and a short pool can still hang a sell", async function () {
    const { founder, alice, gcc, usdt, ex } = await deploy();
    await deposit(ex, usdt, alice, 100n * ONE);
    await ex.connect(founder).requestEquityWithdraw(60n * ONE);
    await increase(7n * DAY);
    await ex.executeEquityWithdraw(1);

    await gcc.connect(alice).approve(await ex.getAddress(), ethers.MaxUint256);
    const unlock = (await now()) + 400n * DAY;
    await ex.connect(alice).stake(1n * ONE, unlock, 0);

    await ex.connect(founder).requestEquityWithdraw(1n * ONE);
    await increase(7n * DAY);
    await expectRevert(ex.executeEquityWithdraw(2), "votes");

    const before = await gcc.balanceOf(alice.address);
    await ex.connect(alice).placePublicSell(50n * ONE);
    expect(await gcc.balanceOf(alice.address)).to.equal(before - 50n * ONE);
    expect(await ex.orderIdSeq()).to.equal(1n);
    await increase(366n * DAY);
    expect(await ex.hasStalePublicOrder()).to.equal(true);
  });

  it("sells the whole amount at the public price or refuses", async function () {
    const { founder, alice, gcc, usdt, ex } = await deploy();
    await deposit(ex, usdt, alice, 100n * ONE);
    await ex.connect(founder).requestEquityWithdraw(60n * ONE);
    await increase(7n * DAY);
    await ex.executeEquityWithdraw(1);
    await gcc.connect(alice).approve(await ex.getAddress(), ethers.MaxUint256);
    expect(await ex.equityPool()).to.equal(40n * ONE);

    await ex.connect(alice).placePublicSell(40n * ONE);
    expect(await ex.orderIdSeq()).to.equal(1n);
    expect(await ex.equityPool()).to.equal(40n * ONE);
    const gasPrice = 1_000_000_000_000n;
    const fee = (60000n * gasPrice) / 1_000_000_000_000n;
    const founderBefore = await usdt.balanceOf(founder.address);
    await ex.connect(founder).settlePublicOrders({ gasPrice });
    expect(await ex.equityPool()).to.equal(0n);
    expect(await usdt.balanceOf(founder.address)).to.equal(founderBefore + fee);
    expect(await usdt.balanceOf(alice.address)).to.equal(40n * ONE - fee);
    expect(await gcc.balanceOf(alice.address)).to.equal(60n * ONE);
    await ex.connect(alice).placePublicSell(1n * ONE);
    expect(await ex.orderIdSeq()).to.equal(2n);
  });

  it("ends an equity borrow once the fixed voters can no longer change the result", async function () {
    const { founder, alice, bob, gcc, usdt, ex } = await deploy();
    await deposit(ex, usdt, alice, 100n * ONE);
    await ex.connect(founder).requestEquityWithdraw(80n * ONE);
    await increase(7n * DAY);
    await ex.executeEquityWithdraw(1);
    await gcc.connect(alice).transfer(bob.address, 2n * ONE);
    await approveGcc(gcc, ex, alice);
    await approveGcc(gcc, ex, bob);
    const unlock = (await now()) + 30n * DAY;
    await ex.connect(alice).stake(1n * ONE, unlock, 0);
    await ex.connect(bob).stake(1n * ONE, unlock, 0);

    await ex.connect(founder).requestEquityWithdraw(10n * ONE);
    await ex.connect(alice).voteEquityWithdraw(2, true);
    expect((await ex.withdrawRequests(2)).executed).to.equal(false);

    const proxyBefore = await usdt.balanceOf(founder.address);
    await ex.connect(bob).voteEquityWithdraw(2, true);
    const passed = await ex.withdrawRequests(2);
    expect(passed.executed).to.equal(true);
    expect(passed.closed).to.equal(true);
    expect(await usdt.balanceOf(founder.address)).to.equal(proxyBefore + 10n * ONE);

    await ex.connect(founder).requestEquityWithdraw(1n * ONE);
    await ex.connect(alice).voteEquityWithdraw(3, false);
    const failed = await ex.withdrawRequests(3);
    expect(failed.executed).to.equal(false);
    expect(failed.closed).to.equal(true);
    await expectRevert(ex.connect(bob).voteEquityWithdraw(3, false), "ended");
    await expectRevert(ex.executeEquityWithdraw(3), "ended");
  });

  it("sends an idle dividend into the pool and keeps price-zero stakes at coefficient 1", async function () {
    const { founder, alice, bob, gcc, usdt, ex } = await deploy();
    await deposit(ex, usdt, alice, 100n * ONE);
    await ex.connect(founder).requestEquityWithdraw(80n * ONE);
    await increase(7n * DAY);
    await ex.executeEquityWithdraw(1);

    await gcc.connect(alice).approve(await ex.getAddress(), ethers.MaxUint256);
    await gcc.connect(alice).transfer(founder.address, 2n * ONE);
    await gcc.connect(founder).approve(await ex.getAddress(), ethers.MaxUint256);
    const unlock = (await now()) + 30n * DAY;
    const periodStart = await now();
    await ex.connect(alice).stake(1n * ONE, unlock, 0);
    await ex.connect(founder).stake(1n * ONE, unlock, 0);
    await increase(100n);
    await mintUsdt(usdt, ex, founder, 1n * ONE);
    await ex.connect(founder).bidGuarantee(1n * ONE);
    await increase(100n);
    const periodEnd = await now();

    await mintUsdt(usdt, ex, founder, 300n * ONE);
    await ex.connect(founder).contribute(300n * ONE, periodStart, periodEnd, 0);
    const alicePos = await ex.positions(1);
    const founderPos = await ex.positions(2);
    const aliceSeconds = periodEnd - alicePos.lockStart;
    const founderSeconds = periodEnd - founderPos.lockStart;
    const bonusSeconds = periodEnd - founderPos.guarantorSince;
    const aliceWeight = aliceSeconds;
    const founderWeight = founderSeconds + bonusSeconds;
    const dividend = 200n * ONE;
    const aliceExpected = (dividend * aliceWeight) / (aliceWeight + founderWeight);
    expect(await ex.claimableUsdt(alice.address)).to.equal(aliceExpected);
    expect(await ex.claimableUsdt(founder.address)).to.equal(dividend - aliceExpected);
    expect(bonusSeconds < founderSeconds).to.equal(true);
    expect(founderPos.guarantorSince > founderPos.lockStart).to.equal(true);
    const quote = await ex.quote();
    expect(quote > ONE).to.equal(true);
  });

  it("clears the proxy after a terminate vote and does not appoint a successor", async function () {
    const { founder, alice, usdt, ex } = await deploy();
    await deposit(ex, usdt, alice, 10n * ONE);
    await ex.connect(founder).requestEquityWithdraw(9n * ONE);
    await increase(7n * DAY);
    await ex.executeEquityWithdraw(1);
    const gcc = await ethers.getContractAt("GCC", await ex.gcc());
    await approveGcc(gcc, ex, alice);
    const unlock = (await now()) + 90n * DAY;
    await ex.connect(alice).stake(1n * ONE, unlock, 0);
    await expectRevert(ex.connect(alice).proposeTerminateProxy(founder.address), "venture");

    const periodStart = (await now()) - DAY;
    const periodEnd = await now();
    await mintUsdt(usdt, ex, founder, 600_000_000n * ONE);
    await ex.connect(founder).contribute(600_000_000n * ONE, periodStart, periodEnd, 0);

    await ex.connect(alice).proposeVenture();
    await ex.connect(alice).voteVenture(true);
    await increase(7n * DAY);
    await ex.closeVenture();
    expect(await ex.ventureDone()).to.equal(true);
    expect(await ex.proxy()).to.equal(founder.address);

    await expectRevert(ex.connect(alice).proposeTerminateProxy(alice.address), "target");
    await ex.connect(alice).proposeTerminateProxy(founder.address);
    await ex.connect(alice).voteTerminateProxy(true);
    await increase(7n * DAY);
    await ex.closeTerminateProxy();
    expect(await ex.proxy()).to.equal(ethers.ZeroAddress);
    await expectRevert(ex.connect(founder).contribute(ONE, periodStart, periodEnd, 0), "proxy");
    await expectRevert(ex.connect(founder).setProxy(alice.address), "fixed");
  });
});

async function gccOf(ex, user) {
  const gcc = await ethers.getContractAt("GCC", await ex.gcc());
  return gcc.balanceOf(user.address);
}
