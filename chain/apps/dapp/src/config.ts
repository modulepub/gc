/** 本地部署地址：运行 migrate 后由 deployments/addresses-latest.json 同步到此或通过 Vite env 覆盖 */
export const DEPLOY = {
  fullHost: import.meta.env.VITE_TRON_FULL_HOST || 'http://127.0.0.1:9090',
  gcc: import.meta.env.VITE_GCC_ADDRESS || '',
  usdt: import.meta.env.VITE_USDT_ADDRESS || '',
  exchange: import.meta.env.VITE_EXCHANGE_ADDRESS || '',
  roles: {
    proxy: import.meta.env.VITE_PROXY_ADDRESS || '',
    guarantor: import.meta.env.VITE_GUARANTOR_ADDRESS || ''
  }
};

export const PORTAL_BASE = import.meta.env.VITE_PORTAL_API || '/portal';

export type Role = 'holder' | 'proxy' | 'guarantor' | 'guest';
