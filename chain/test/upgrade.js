const { expect } = require("chai");
const { ethers } = require("hardhat");

const ONE = 1_000_000n;

async function expectRevert(promise, reason) {
  try {
    await promise;
  } catch (error) {
    expect(String(error.message)).to.include(reason);
    return;
  }
  throw new Error(`expected revert ${reason}`);
}

async function deployProxy() {
  const [owner, alice] = await ethers.getSigners();
  const supply = 200_000_000n * ONE;
  const gcc = await (await ethers.getContractFactory("GCC")).deploy(supply);
  const usdt = await (await ethers.getContractFactory("MockUSDT")).deploy();
  const Ex = await ethers.getContractFactory("GCCExchange");
  const impl = await Ex.deploy();
  const admin = await (await ethers.getContractFactory("ProxyAdmin")).deploy(owner.address);
  const proxy = await (await ethers.getContractFactory("ExchangeProxy")).deploy(
    await impl.getAddress(),
    await admin.getAddress(),
    await gcc.getAddress(),
    await usdt.getAddress(),
    owner.address
  );
  const ex = Ex.attach(await proxy.getAddress());
  await gcc.transfer(await proxy.getAddress(), supply);
  return { owner, alice, gcc, usdt, ex, impl, admin, proxy };
}

describe("升级口子", function () {
  it("只有 ProxyAdmin owner 能换实现，换完状态不变", async function () {
    const { owner, alice, gcc, usdt, ex, admin, proxy } = await deployProxy();

    await usdt.mint(alice.address, 100n * ONE);
    await usdt.connect(alice).approve(await proxy.getAddress(), 100n * ONE);
    await ex.connect(alice).deposit(100n * ONE);

    const inventory = await ex.inventory();
    const pool = await ex.equityPool();
    const bal = await gcc.balanceOf(alice.address);

    await expectRevert(
      admin.connect(alice).upgrade(await proxy.getAddress(), await proxy.getAddress()),
      "owner"
    );

    await expectRevert(proxy.connect(alice).upgradeTo(await proxy.getAddress()), "admin");

    const V2 = await ethers.getContractFactory("GCCExchangeV2Mock");
    const impl2 = await V2.deploy();
    await admin.connect(owner).upgrade(await proxy.getAddress(), await impl2.getAddress());

    const ex2 = V2.attach(await proxy.getAddress());
    expect(await ex2.version()).to.equal("2.0.0");
    expect(await ex2.ping()).to.equal(42n);
    expect(await ex2.inventory()).to.equal(inventory);
    expect(await ex2.equityPool()).to.equal(pool);
    expect(await gcc.balanceOf(alice.address)).to.equal(bal);
    expect(await admin.getProxyImplementation(await proxy.getAddress())).to.equal(
      await impl2.getAddress()
    );
  });
});
