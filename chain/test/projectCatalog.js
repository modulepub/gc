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
  const catalog = await (await ethers.getContractFactory("GccProjectCatalog")).deploy(
    await proxy.getAddress(),
    founder.address,
    await gcc.getAddress(),
    "山东省卿卿网络科技有限公司",
    "青岛众联共识网络科技有限公司"
  );
  return { founder, alice, bob, gcc, usdt, ex, proxy, catalog };
}

function copies(name, summary, industry) {
  const body = "# " + name + "\n\n" + summary;
  return [Array(6).fill(name), Array(6).fill(summary), Array(6).fill(industry), Array(6).fill(body)];
}

describe("项目发起", function () {
  it("钱包持有 1 GCC 才能发起；质押转走就不算；服务公司不受限", async function () {
    const { founder, alice, bob, gcc, usdt, ex, proxy, catalog } = await deploy();

    await usdt.mint(alice.address, 2n * ONE);
    await usdt.connect(alice).approve(await proxy.getAddress(), 2n * ONE);
    await ex.connect(alice).deposit(2n * ONE);

    await catalog.connect(alice).publish("alpha", ...copies("Alpha", "Alpha note", "社区"));
    expect(await catalog.projectCount()).to.equal(1n);
    const locale = await catalog.localeAt(1, 0);
    expect(locale[0]).to.equal("Alpha");

    await expectRevert(catalog.connect(bob).publish("beta", ...copies("Beta", "Beta note", "社区")), "gcc");

    await gcc.connect(alice).transfer(bob.address, 1n * ONE);
    await expectRevert(catalog.connect(bob).publish("alpha", ...copies("Hacked", "Hacked note", "社区")), "owner");

    await gcc.connect(alice).transfer(await proxy.getAddress(), 1n * ONE);
    await expectRevert(catalog.connect(alice).publish("gamma", ...copies("Gamma", "Gamma note", "社区")), "gcc");

    await catalog.connect(founder).publish("delta", ...copies("Delta", "Delta note", "社区"));
    expect(await catalog.projectCount()).to.equal(2n);

    const p1 = await catalog.projectAt(1);
    expect(p1[1]).to.equal("Alpha");
  });
});
