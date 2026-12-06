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
  await usdt.setExchange(await proxy.getAddress());
  return { founder, alice, gcc, usdt, ex, proxy };
}

describe("USDT 转入按公价换 GCC", function () {
  it("transfer 到兑换合约后按公价转出 GCC", async function () {
    const { alice, gcc, usdt, ex, proxy } = await deploy();
    await usdt.mint(alice.address, 10n * ONE);
    const inventory = await ex.inventory();

    await usdt.connect(alice).transfer(await proxy.getAddress(), 4n * ONE);

    expect(await gcc.balanceOf(alice.address)).to.equal(4n * ONE);
    expect(await usdt.balanceOf(alice.address)).to.equal(6n * ONE);
    expect(await usdt.balanceOf(await proxy.getAddress())).to.equal(4n * ONE);
    expect(await ex.inventory()).to.equal(inventory - 4n * ONE);
    expect(await ex.equityPool()).to.equal(4n * ONE);
  });

  it("转给别人不会换 GCC，deposit 仍只换一次", async function () {
    const { alice, gcc, usdt, ex, proxy } = await deploy();
    await usdt.mint(alice.address, 10n * ONE);
    await usdt.connect(alice).transfer(alice.address, 1n * ONE);
    expect(await gcc.balanceOf(alice.address)).to.equal(0n);

    await usdt.connect(alice).approve(await proxy.getAddress(), 3n * ONE);
    await ex.connect(alice).deposit(3n * ONE);
    expect(await gcc.balanceOf(alice.address)).to.equal(3n * ONE);
  });

  it("不是 USDT 合约不能直接调用回调", async function () {
    const { alice, ex } = await deploy();
    await expectRevert(ex.connect(alice).onUsdtReceived(alice.address, ONE), "usdt");
  });

  it("创始人可以换成新的测试币，之后只有新币的 transfer 会换 GCC", async function () {
    const { founder, alice, gcc, usdt, ex, proxy } = await deploy();
    const next = await (await ethers.getContractFactory("MockUSDT")).deploy();
    await expectRevert(ex.connect(alice).adoptUsdt(await next.getAddress()), "admin");
    await ex.connect(founder).adoptUsdt(await next.getAddress());
    await next.setExchange(await proxy.getAddress());

    await usdt.mint(alice.address, ONE);
    await expectRevert(usdt.connect(alice).transfer(await proxy.getAddress(), ONE), "usdt");

    await next.mint(alice.address, 2n * ONE);
    await next.connect(alice).transfer(await proxy.getAddress(), 2n * ONE);
    expect(await gcc.balanceOf(alice.address)).to.equal(2n * ONE);
  });
});
