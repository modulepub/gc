/** TronWeb 实例（版本差异大，DApp 层用宽松类型） */
export type TronWebLike = {
  ready?: boolean;
  defaultAddress?: { base58?: string };
  address: { fromHex: (hex: string) => string };
  contract: (abi: readonly unknown[], address: string) => Promise<ContractLike>;
};

export type ContractCallSend = {
  send: (o: { feeLimit: number }) => Promise<unknown>;
  call: () => Promise<unknown>;
};

export type ContractMethod = (...args: unknown[]) => ContractCallSend;

export type ContractLike = Record<string, ContractMethod>;
