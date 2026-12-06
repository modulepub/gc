/** 投票文档版本。正文只进事件；contentHashOf 绑定投票。 */
export const DOCUMENT_ABI = [
  {
    inputs: [
      { name: 'key', type: 'bytes32' },
      { name: 'kind', type: 'uint8' },
      { name: 'voteId', type: 'uint256' },
      { name: 'authorName', type: 'string' },
      { name: 'title', type: 'string' },
      { name: 'body', type: 'string' },
    ],
    name: 'publishAndBind',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: '', type: 'uint8' },
      { name: '', type: 'uint256' },
    ],
    name: 'contentHashOf',
    outputs: [{ type: 'bytes32' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ name: '', type: 'bytes32' }],
    name: 'versionOf',
    outputs: [{ type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const

export const VOTE_STATUS_ABI = [
  { inputs: [], name: 'bankruptcyVote', outputs: [{ type: 'address' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'bool' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'ventureVote', outputs: [{ type: 'address' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'bool' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'terminateProxyVote', outputs: [{ type: 'address' }, { type: 'address' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'bool' }], stateMutability: 'view', type: 'function' },
  { inputs: [{ name: 'id', type: 'uint256' }], name: 'withdrawRequests', outputs: [{ type: 'address' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'uint256' }, { type: 'bool' }, { type: 'bool' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'bankrupt', outputs: [{ type: 'bool' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'ventureDone', outputs: [{ type: 'bool' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'proxy', outputs: [{ type: 'address' }], stateMutability: 'view', type: 'function' },
] as const

export const VOTE_ID_ABI = [
  { inputs: [], name: 'bankruptcyEpoch', outputs: [{ type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'ventureEpoch', outputs: [{ type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'terminateProxyEpoch', outputs: [{ type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'withdrawRequestSeq', outputs: [{ type: 'uint256' }], stateMutability: 'view', type: 'function' },
] as const

export const GCC_DOCUMENT_ADDRESS = 'TDyj1qnm567KZtCAEJMdWvXiKtpCJQXkdt'
