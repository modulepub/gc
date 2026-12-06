/** 积分合约只读。地址在部署后写入。 */
export const LEDGER_READ_ABI = [
  {
    inputs: [],
    name: 'pointsPool',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'profitCount',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: '', type: 'address' }],
    name: 'pointsOf',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const

export const GCC_LEDGER_ADDRESS = 'TYLafQ38Ne49NzHkmjY5qArKSbT5PPit2Z'
