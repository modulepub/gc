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
  return { founder, alice, bob, gcc, usdt, ex, proxy };
}

describe("项目来源分红", function () {
  it("有定向投资人时只给该项目，无定向投资人时回全体", async function () {
    const { founder, alice, bob, gcc, usdt, ex, proxy } = await deploy();

    await usdt.mint(alice.address, 100n * ONE);
    await usdt.connect(alice).approve(await proxy.getAddress(), 100n * ONE);
    await ex.connect(alice).deposit(100n * ONE);

    await ex.connect(founder).requestEquityWithdraw(60n * ONE);
    await increase(7n * DAY);
    await ex.executeEquityWithdraw(1);

    await gcc.connect(alice).transfer(bob.address, 10n * ONE);
    await gcc.connect(alice).approve(await proxy.getAddress(), ethers.MaxUint256);
    await gcc.connect(bob).approve(await proxy.getAddress(), ethers.MaxUint256);

    const start = await now();
    const unlock = start + 30n * DAY;
    await ex.connect(alice).stake(10n * ONE, unlock, 1);
    await ex.connect(bob).stake(10n * ONE, unlock, 0);
    await increase(10n);
    const end = await now();

    await usdt.mint(founder.address, 1000n * ONE);
    await usdt.connect(founder).approve(await proxy.getAddress(), ethers.MaxUint256);

    await ex.connect(founder).contribute(300n * ONE, start, end, 1);
    expect(await ex.claimableUsdt(alice.address)).to.equal(200n * ONE);
    expect(await ex.claimableUsdt(bob.address)).to.equal(0n);

    await ex.connect(founder).contribute(300n * ONE, start, end, 2);
    const a2 = await ex.claimableUsdt(alice.address);
    const b2 = await ex.claimableUsdt(bob.address);
    expect(a2 + b2).to.equal(400n * ONE);
    expect(a2 > 200n * ONE).to.equal(true);
    expect(b2 > 0n).to.equal(true);

    await ex.connect(founder).contribute(300n * ONE, start, end, 0);
    const a3 = await ex.claimableUsdt(alice.address);
    const b3 = await ex.claimableUsdt(bob.address);
    expect(a3 + b3).to.equal(600n * ONE);
    expect(a3 > a2).to.equal(true);
    expect(b3 > b2).to.equal(true);

    const p1 = await ex.positions(1);
    const p2 = await ex.positions(2);
    expect(p1[9]).to.equal(1n);
    expect(p2[9]).to.equal(0n);
  });
});
