import { useState } from 'react';
import { DEPLOY } from '../config';
import { EXCHANGE_ABI, USDT_ABI, parseUnits, requireAddresses } from '../tron/contracts';
import type { TronWebLike } from '../tron/types';

type Props = { tronWeb: TronWebLike; address: string };

export function GuarantorConsole({ tronWeb, address }: Props) {
  const [guarantee, setGuarantee] = useState('10000');
  const [requestId, setRequestId] = useState('1');
  const [status, setStatus] = useState('');

  const bid = async () => {
    try {
      requireAddresses();
      const amt = parseUnits(guarantee);
      const usdt = await tronWeb.contract(USDT_ABI, DEPLOY.usdt);
      const ex = await tronWeb.contract(EXCHANGE_ABI, DEPLOY.exchange);
      await usdt.approve(DEPLOY.exchange, amt).send({ feeLimit: 100_000_000 });
      await ex.bidGuarantee(amt).send({ feeLimit: 150_000_000 });
      setStatus('担保价已锁定');
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    }
  };

  const approveWithdraw = async () => {
    try {
      requireAddresses();
      const ex = await tronWeb.contract(EXCHANGE_ABI, DEPLOY.exchange);
      await ex.approveEquityWithdraw(Number(requestId)).send({ feeLimit: 100_000_000 });
      setStatus('已联署借用申请');
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    }
  };

  const executeWithdraw = async () => {
    try {
      requireAddresses();
      const ex = await tronWeb.contract(EXCHANGE_ABI, DEPLOY.exchange);
      await ex.executeEquityWithdraw(Number(requestId)).send({ feeLimit: 150_000_000 });
      setStatus('借用已执行，USDT 至 proxy');
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <section className="panel">
      <h2>担保公司操作台</h2>
      <p className="hint">锁定担保价、审批股本借用（份额 &gt; 1/2 后 execute）。钱包：{address || '未连接'}</p>
      <div className="row">
        <label>
          担保 USDT
          <input value={guarantee} onChange={(e) => setGuarantee(e.target.value)} />
        </label>
        <button type="button" className="primary" onClick={bid}>
          bidGuarantee
        </button>
      </div>
      <div className="row">
        <label>
          借用申请 ID
          <input value={requestId} onChange={(e) => setRequestId(e.target.value)} />
        </label>
        <button type="button" className="primary" onClick={approveWithdraw}>
          联署 approve
        </button>
        <button type="button" className="primary" onClick={executeWithdraw}>
          执行 execute
        </button>
      </div>
      {status && <p>{status}</p>}
    </section>
  );
}
