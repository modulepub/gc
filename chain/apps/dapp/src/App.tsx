import { useEffect, useMemo, useState } from 'react';
import { ArticleFeed } from './components/ArticleFeed';
import { GuarantorConsole } from './components/GuarantorConsole';
import { HolderConsole } from './components/HolderConsole';
import { ProxyConsole } from './components/ProxyConsole';
import { DEPLOY, Role } from './config';
import { useTronWeb } from './tron/useTronWeb';
import { EXCHANGE_ABI } from './tron/contracts';

type Tab = 'home' | 'holder' | 'proxy' | 'guarantor';

export default function App() {
  const { tronWeb, address, ready, connect, error } = useTronWeb();
  const [tab, setTab] = useState<Tab>('home');
  const [onChainProxy, setOnChainProxy] = useState('');
  const [role, setRole] = useState<Role>('guest');

  useEffect(() => {
    if (!ready || !address || !DEPLOY.exchange) return;
    (async () => {
      try {
        const ex = await tronWeb.contract(EXCHANGE_ABI, DEPLOY.exchange);
        const p = await ex.proxy().call();
        const proxyHex =
          typeof p === 'string' && p.startsWith('T')
            ? p
            : tronWeb.address.fromHex(String(p));
        setOnChainProxy(proxyHex);
        const cfgProxy = DEPLOY.roles.proxy;
        const cfgGuar = DEPLOY.roles.guarantor;
        if (address === proxyHex || (cfgProxy && address === cfgProxy)) setRole('proxy');
        else if (cfgGuar && address === cfgGuar) setRole('guarantor');
        else if (ready) setRole('holder');
      } catch {
        if (ready) setRole('holder');
      }
    })();
  }, [ready, address, tronWeb]);

  const roleLabel = useMemo(() => {
    switch (role) {
      case 'proxy':
        return '服务公司链上身份';
      case 'guarantor':
        return '担保公司';
      case 'holder':
        return '持有人';
      default:
        return '访客';
    }
  }, [role]);

  return (
    <div className="app-shell">
      <header className="top">
        <div>
          <h1 style={{ margin: 0, fontSize: '1.35rem' }}>GCC 人类社区共识 · DApp</h1>
          <p className="hint" style={{ margin: '0.25rem 0 0' }}>
            波场本地 / TronLink · 分身份操作台 + 服务公司门户动态
          </p>
        </div>
        <div className="row">
          <span className={`badge ${role === 'guest' ? '' : role}`}>{roleLabel}</span>
          <button type="button" className="primary" onClick={connect}>
            {ready ? '刷新钱包' : '连接 TronLink'}
          </button>
        </div>
      </header>

      {error && <p className="error">{error}</p>}
      {address && (
        <p className="mono panel">
          当前地址：{address}
          {onChainProxy && (
            <>
              <br />
              链上 proxy：{onChainProxy}
            </>
          )}
        </p>
      )}

      {!DEPLOY.exchange && (
        <p className="panel error">
          未配置合约地址。请先在本机执行 TronBox 部署，并运行 <code>node scripts/sync-deploy-env.js</code> 生成{' '}
          <code>apps/dapp/.env.local</code>。
        </p>
      )}

      <nav className="tabs">
        {(
          [
            ['home', '首页动态'],
            ['holder', '持有人'],
            ['proxy', '服务公司'],
            ['guarantor', '担保公司']
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={tab === id ? 'active' : ''}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {(tab === 'home' || tab === 'holder') && <ArticleFeed />}
      {tab === 'holder' && ready && <HolderConsole tronWeb={tronWeb} address={address} />}
      {tab === 'proxy' && (
        <>
          {role !== 'proxy' && (
            <p className="panel hint">请切换 TronLink 到部署时的 proxy 账户，或使用「服务公司门户」链下登录发布动态。</p>
          )}
          {ready && <ProxyConsole tronWeb={tronWeb} address={address} />}
        </>
      )}
      {tab === 'guarantor' && ready && <GuarantorConsole tronWeb={tronWeb} address={address} />}
    </div>
  );
}
