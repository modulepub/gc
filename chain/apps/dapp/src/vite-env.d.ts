/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_TRON_FULL_HOST: string;
  readonly VITE_GCC_ADDRESS: string;
  readonly VITE_USDT_ADDRESS: string;
  readonly VITE_EXCHANGE_ADDRESS: string;
  readonly VITE_PROXY_ADDRESS: string;
  readonly VITE_GUARANTOR_ADDRESS: string;
  readonly VITE_PORTAL_API: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
