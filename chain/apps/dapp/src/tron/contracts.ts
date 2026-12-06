import { DEPLOY } from '../config';

export const GCC_ABI = [
  {
    name: 'balanceOf',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'owner', type: 'address' }],
    outputs: [{ type: 'uint256' }]
  },
  {
    name: 'approve',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'spender', type: 'address' }, { name: 'value', type: 'uint256' }],
    outputs: [{ type: 'bool' }]
  },
  {
    name: 'transfer',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'to', type: 'address' }, { name: 'value', type: 'uint256' }],
    outputs: [{ type: 'bool' }]
  }
] as const;

export const USDT_ABI = [
  ...GCC_ABI,
  {
    name: 'mint',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [{ name: 'to', type: 'address' }, { name: 'amount', type: 'uint256' }],
    outputs: []
  }
] as const;

export const EXCHANGE_ABI = [
  { name: 'deposit', type: 'function', inputs: [{ type: 'uint256' }], outputs: [] },
  { name: 'redeem', type: 'function', inputs: [{ type: 'uint256' }], outputs: [] },
  { name: 'stake', type: 'function', inputs: [{ type: 'uint256' }, { type: 'uint256' }], outputs: [] },
  { name: 'unstake', type: 'function', inputs: [{ type: 'uint256' }], outputs: [] },
  { name: 'claim', type: 'function', inputs: [], outputs: [] },
  { name: 'contribute', type: 'function', inputs: [{ type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }], outputs: [] },
  { name: 'bidGuarantee', type: 'function', inputs: [{ type: 'uint256' }], outputs: [] },
  { name: 'requestEquityWithdraw', type: 'function', inputs: [{ type: 'uint256' }], outputs: [] },
  { name: 'voteEquityWithdraw', type: 'function', inputs: [{ type: 'uint256' }, { type: 'bool' }], outputs: [] },
  { name: 'executeEquityWithdraw', type: 'function', inputs: [{ type: 'uint256' }], outputs: [] },
  { name: 'equityPool', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'quote', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'equityGap', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'stakeCapacity', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'inventory', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'proxy', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { name: 'claimableUsdt', type: 'function', stateMutability: 'view', inputs: [{ type: 'address' }], outputs: [{ type: 'uint256' }] }
] as const;

export function requireAddresses() {
  if (!DEPLOY.exchange || !DEPLOY.gcc || !DEPLOY.usdt) {
    throw new Error('请配置合约地址：复制 deployments/addresses-latest.json 到 apps/dapp/.env.local 或运行 scripts/sync-deploy-env.js');
  }
}

/** 1 枚 GCC（6 位小数）→ 链上整数 */
export function parseUnits(amount: string, decimals = 6): string {
  const [whole, frac = ''] = amount.trim().split('.');
  const f = (frac + '000000').slice(0, decimals);
  const w = BigInt(whole || '0');
  const unit = 10n ** BigInt(decimals);
  return (w * unit + BigInt(f)).toString();
}

export function formatUnits(raw: string | bigint, decimals = 6): string {
  const v = typeof raw === 'bigint' ? raw : BigInt(raw);
  const unit = 10n ** BigInt(decimals);
  const whole = v / unit;
  const frac = v % unit;
  const fs = frac.toString().padStart(decimals, '0').replace(/0+$/, '');
  return fs ? `${whole}.${fs}` : whole.toString();
}
