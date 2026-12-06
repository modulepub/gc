const { expect } = require("chai");
const { ethers } = require("hardhat");

const ONE = 1_000_000n;
const DAY = 24n * 60n * 60n;

async function expectRevert(promise, reason) {
  try { await promise; } catch (error) {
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
    await impl.getAddress(), await admin.getAddress(), await gcc.getAddress(), await usdt.getAddress(), founder.address
  );
  const ex = Ex.attach(await proxy.getAddress());
  await gcc.transfer(await proxy.getAddress(), supply);
  const doc = await (await ethers.getContractFactory("GccDocument")).deploy(await proxy.getAddress());
  return { founder, alice, gcc, usdt, ex, proxy, doc };
}

describe("投票文档版本", function () {
  it("发起人绑定正文，同 key 递增版本，非发起人不能绑", async function () {
    const { founder, alice, usdt, ex, proxy, doc } = await deploy();
    await usdt.mint(alice.address, 100n * ONE);
    await usdt.connect(alice).approve(await proxy.getAddress(), 100n * ONE);
    await ex.connect(alice).deposit(100n * ONE);

    await ex.connect(founder).requestEquityWithdraw(60n * ONE);
    expect(await ex.withdrawRequestSeq()).to.equal(1n);

    const key = ethers.keccak256(ethers.toUtf8Bytes("borrow-1"));
    await doc.connect(founder).publishAndBind(key, 4, 1, "服务公司", "借款说明", "用于社区项目");
    expect(await doc.contentHashOf(4, 1)).to.not.equal(ethers.ZeroHash);
    expect(await doc.versionOf(key)).to.equal(1n);

    await expectRevert(
      doc.connect(founder).publishAndBind(key, 4, 1, "服务公司", "再绑一次", "不行"),
      "bound"
    );

    await ex.connect(founder).requestEquityWithdraw(10n * ONE);
    expect(await ex.withdrawRequestSeq()).to.equal(2n);
    await doc.connect(founder).publishAndBind(key, 4, 2, "服务公司", "修订版", "修订后的正文");
    expect(await doc.versionOf(key)).to.equal(2n);
    expect(await doc.contentHashOf(4, 2)).to.not.equal(ethers.ZeroHash);

    await ex.connect(founder).requestEquityWithdraw(5n * ONE);
    await expectRevert(
      doc.connect(alice).publishAndBind(key, 4, 3, "路人", "劫持", "不行"),
      "proposer"
    );

    await expectRevert(
      doc.connect(alice).publishAndBind(key, 4, 3, "路人", "超长", "a".repeat(3001)),
      "body"
    );
  });
});
