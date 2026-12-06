/** 项目目录。定向投资质押时从这里选项目。 */
export const PROJECT_CATALOG_ABI = [
  {
    inputs: [],
    name: 'projectCount',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'id', type: 'uint256' }],
    name: 'projectAt',
    outputs: [
      { name: 'code', type: 'string' },
      { name: 'name', type: 'string' },
      { name: 'summary', type: 'string' },
      { name: 'industry', type: 'string' },
      { name: 'active', type: 'bool' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: 'id', type: 'uint256' }, { name: 'locale', type: 'uint8' }],
    name: 'localeAt',
    outputs: [
      { name: 'name', type: 'string' },
      { name: 'summary', type: 'string' },
      { name: 'industry', type: 'string' },
      { name: 'body', type: 'string' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: '', type: 'uint256' }],
    name: 'stakeProject',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: 'code', type: 'string' },
      { name: 'names', type: 'string[]' },
      { name: 'summaries', type: 'string[]' },
      { name: 'industries', type: 'string[]' },
      { name: 'bodies', type: 'string[]' },
    ],
    name: 'publish',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'positionId', type: 'uint256' },
      { name: 'projectId', type: 'uint256' },
    ],
    name: 'bindStake',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [],
    name: 'proxyName',
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'guarantorName',
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const

/** 部署后写入。空字符串表示目录还没发布。 */
export const GCC_PROJECT_CATALOG_ADDRESS = 'TCCU4ihuK7oiJDequ2DAxbnWs7VtR3Lnnk'
