const GCC = artifacts.require('GCC');
const MockUSDT = artifacts.require('MockUSDT');
const GCCExchange = artifacts.require('GCCExchange');
const ProxyAdmin = artifacts.require('ProxyAdmin');
const ExchangeProxy = artifacts.require('ExchangeProxy');
const fs = require('fs');
const path = require('path');

const SUPPLY = '200000000000000'; // 200M * 1e6

module.exports = async function (deployer, network, accounts) {
  const deployerAddr = accounts[0];
  const proxyAddr = accounts[1] || deployerAddr;
  const userAddr = accounts[2] || deployerAddr;
  const guarantorAddr = accounts[3] || deployerAddr;
  // 本地/测试网默认部署账号兼升级 owner；主网必须用 TRON_UPGRADE_OWNER 指向冷钱包
  const upgradeOwner = process.env.TRON_UPGRADE_OWNER || deployerAddr;

  await deployer.deploy(GCC, SUPPLY);
  const gcc = await GCC.deployed();
  await deployer.deploy(MockUSDT);
  const usdt = await MockUSDT.deployed();

  // 代理模式：先实现，再 ProxyAdmin，最后代理（构造函数里原子初始化）
  await deployer.deploy(GCCExchange);
  const impl = await GCCExchange.deployed();
  await deployer.deploy(ProxyAdmin, upgradeOwner);
  const admin = await ProxyAdmin.deployed();
  await deployer.deploy(
    ExchangeProxy,
    impl.address,
    admin.address,
    gcc.address,
    usdt.address,
    proxyAddr
  );
  const proxy = await ExchangeProxy.deployed();

  await gcc.transfer(proxy.address, SUPPLY);
  await usdt.setExchange(proxy.address);

  const mintAmount = '10000000000000'; // 10M USDT
  await usdt.mint(deployerAddr, mintAmount);
  await usdt.mint(userAddr, mintAmount);
  await usdt.mint(proxyAddr, mintAmount);
  await usdt.mint(guarantorAddr, mintAmount);

  const out = {
    network,
    deployedAt: new Date().toISOString(),
    gcc: gcc.address,
    usdt: usdt.address,
    exchange: proxy.address,
    exchangeImplementation: impl.address,
    proxyAdmin: admin.address,
    upgradeOwner,
    roles: {
      deployer: deployerAddr,
      proxy: proxyAddr,
      sampleUser: userAddr,
      sampleGuarantor: guarantorAddr
    }
  };

  const outDir = path.join(__dirname, '..', 'deployments');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, `addresses-${network}.json`),
    JSON.stringify(out, null, 2)
  );
  fs.writeFileSync(
    path.join(outDir, 'addresses-latest.json'),
    JSON.stringify(out, null, 2)
  );

  console.log('Deployed:', out);
};
