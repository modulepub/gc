import { useState } from 'react';
import { DEPLOY } from '../config';
import type { TronWebLike } from '../tron/types';
import { EXCHANGE_ABI, USDT_ABI, parseUnits, requireAddresses } from '../tron/contracts';
import { getPortalToken, loginPortal, publishArticle } from '../portal/api';

type Props = { tronWeb: TronWebLike; address: string };

export function ProxyConsole({ tronWeb, address }: Props) {
  const [contrib, setContrib] = useState('1000');
  const [withdraw, setWithdraw] = useState('500');
  const [status, setStatus] = useState('');
  const [loginName, setLoginName] = useState('proxy');
  const [password, setPassword] = useState('proxy123');
  const [companyName, setCompanyName] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const portalLogin = async () => {
    try {
      const r = await loginPortal(loginName, password);
      setCompanyName(r.company.companyName);
      setStatus(`门户已登录：${r.company.companyName}`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    }
  };

  const postArticle = async () => {
    try {
      const a = await publishArticle({ title, body, summary: body.slice(0, 80) });
      setStatus(`已发布动态，署名 ${a.companyName}`);
      setTitle('');
      setBody('');
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    }
  };

  const contribute = async () => {
    try {
      requireAddresses();
      const amt = parseUnits(contrib);
      const usdt = await tronWeb.contract(USDT_ABI, DEPLOY.usdt);
      const ex = await tronWeb.contract(EXCHANGE_ABI, DEPLOY.exchange);
      const now = Math.floor(Date.now() / 1000);
      await usdt.approve(DEPLOY.exchange, amt).send({ feeLimit: 100_000_000 });
      await ex.contribute(amt, now - 86400, now).send({ feeLimit: 200_000_000 });
      setStatus('contribute 已提交（P/3 + 30/70）');
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    }
  };

  const requestBorrow = async () => {
    try {
      requireAddresses();
      const ex = await tronWeb.contract(EXCHANGE_ABI, DEPLOY.exchange);
      await ex.requestEquityWithdraw(parseUnits(withdraw)).send({ feeLimit: 100_000_000 });
      setStatus('股本借用申请已提交');
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    }
  };

  const togglePause = async (pause: boolean) => {
    try {
      requireAddresses();
      const ex = await tronWeb.contract(EXCHANGE_ABI, DEPLOY.exchange);
      if (pause) await ex.pause().send({ feeLimit: 50_000_000 });
      else await ex.unpause().send({ feeLimit: 50_000_000 });
      setStatus(pause ? '已暂停用户操作' : '已恢复');
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <>
      <section className="panel">
        <h2>服务公司 · 链上操作台</h2>
        <p className="hint">须使用链上 `proxy` 地址连接 TronLink。当前：{address || '未连接'}</p>
        <div className="row">
          <label>
            contribute USDT
            <input value={contrib} onChange={(e) => setContrib(e.target.value)} />
          </label>
          <button type="button" className="primary" onClick={contribute}>
            注入利润
          </button>
        </div>
        <div className="row">
          <label>
            借用 USDT
            <input value={withdraw} onChange={(e) => setWithdraw(e.target.value)} />
          </label>
          <button type="button" className="primary" onClick={requestBorrow}>
            申请股本借用
          </button>
        </div>
        <div className="row">
          <button type="button" className="primary" onClick={() => togglePause(true)}>
            暂停
          </button>
          <button type="button" className="primary" onClick={() => togglePause(false)}>
            恢复
          </button>
        </div>
      </section>

      <section className="panel">
        <h2>服务公司 · 运营门户（链下登录）</h2>
        <p className="hint">
          与链上钱包分离：账号密码登录后发布动态。用户端展示<strong>署名服务公司</strong>。
          默认测试账号 proxy / proxy123
        </p>
        {!getPortalToken() && !companyName && (
          <div className="row">
            <input placeholder="登录名" value={loginName} onChange={(e) => setLoginName(e.target.value)} />
            <input type="password" placeholder="密码" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" className="primary" onClick={portalLogin}>
              登录
            </button>
          </div>
        )}
        {(getPortalToken() || companyName) && (
          <>
            <p>已登录：{companyName || '服务公司'}</p>
            <input placeholder="标题" value={title} onChange={(e) => setTitle(e.target.value)} style={{ width: '100%', marginBottom: 8 }} />
            <textarea placeholder="正文" value={body} onChange={(e) => setBody(e.target.value)} />
            <div className="row">
              <button type="button" className="primary" onClick={postArticle}>
                发布动态
              </button>
            </div>
          </>
        )}
      </section>
      {status && <p className="panel">{status}</p>}
    </>
  );
}
