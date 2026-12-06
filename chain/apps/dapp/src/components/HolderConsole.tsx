import { useState } from 'react';
import { DEPLOY } from '../config';
import { EXCHANGE_ABI, GCC_ABI, USDT_ABI, formatUnits, parseUnits, requireAddresses } from '../tron/contracts';
import type { TronWebLike } from '../tron/types';

type Props = { tronWeb: TronWebLike; address: string };

export function HolderConsole({ tronWeb, address }: Props) {
  const [amount, setAmount] = useState('100');
  const [status, setStatus] = useState('');
  const [stats, setStats] = useState('');

  const loadStats = async () => {
    requireAddresses();
    const ex = await tronWeb.contract(EXCHANGE_ABI, DEPLOY.exchange);
    const pool = await ex.equityPool().call();
    const q = await ex.quote().call();
    const gap = await ex.equityGap().call();
    const cap = await ex.stakeCapacity().call();
    setStats(
      `机制定价 ${formatUnits(String(q))} USDT/枚 · 股本池 ${formatUnits(String(pool))} · 缺口 ${formatUnits(String(gap))} · 可质押 ${formatUnits(String(cap))}`
    );
  };

  const deposit = async () => {
    try {
      requireAddresses();
      setStatus('处理中…');
      const amt = parseUnits(amount);
      const usdt = await tronWeb.contract(USDT_ABI, DEPLOY.usdt);
      const gcc = await tronWeb.contract(GCC_ABI, DEPLOY.gcc);
      const ex = await tronWeb.contract(EXCHANGE_ABI, DEPLOY.exchange);
      const q = await ex.quote().call();
      const cost = ((BigInt(amt) * BigInt(String(q))) / 1000000n).toString();
      await usdt.approve(DEPLOY.exchange, cost).send({ feeLimit: 100_000_000 });
      await ex.deposit(amt).send({ feeLimit: 150_000_000 });
      setStatus('兑入成功');
      await loadStats();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    }
  };

  const redeem = async () => {
    try {
      requireAddresses();
      setStatus('处理中…');
      const amt = parseUnits(amount);
      const gcc = await tronWeb.contract(GCC_ABI, DEPLOY.gcc);
      const ex = await tronWeb.contract(EXCHANGE_ABI, DEPLOY.exchange);
      await gcc.approve(DEPLOY.exchange, amt).send({ feeLimit: 100_000_000 });
      await ex.redeem(amt).send({ feeLimit: 150_000_000 });
      setStatus('兑出/排队已提交');
      await loadStats();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    }
  };

  const stake = async () => {
    try {
      requireAddresses();
      const amt = parseUnits(amount);
      const gcc = await tronWeb.contract(GCC_ABI, DEPLOY.gcc);
      const ex = await tronWeb.contract(EXCHANGE_ABI, DEPLOY.exchange);
      await gcc.approve(DEPLOY.exchange, amt).send({ feeLimit: 100_000_000 });
      await ex.stake(amt).send({ feeLimit: 150_000_000 });
      setStatus('质押成功');
      await loadStats();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    }
  };

  const claim = async () => {
    try {
      requireAddresses();
      const ex = await tronWeb.contract(EXCHANGE_ABI, DEPLOY.exchange);
      await ex.claim().send({ feeLimit: 100_000_000 });
      setStatus('已领取 USDT 分红');
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <section className="panel">
      <h2>持有人操作台</h2>
      <p className="hint">兑入 / 兑出 / 质押 / 领取分红（连接 TronLink，使用当前钱包）</p>
      <p className="mono">钱包：{address || '未连接'}</p>
      <div className="row">
        <label>
          数量（枚）
          <input value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <button type="button" className="primary" onClick={loadStats}>
          刷新状态
        </button>
      </div>
      {stats && <p>{stats}</p>}
      <div className="row">
        <button type="button" className="primary" onClick={deposit}>
          兑入 (deposit)
        </button>
        <button type="button" className="primary" onClick={redeem}>
          兑出 (redeem)
        </button>
        <button type="button" className="primary" onClick={stake}>
          质押 (stake)
        </button>
        <button type="button" className="primary" onClick={claim}>
          领取分红 (claim)
        </button>
      </div>
      {status && <p className={status.includes('成功') || status.includes('提交') ? '' : 'error'}>{status}</p>}
    </section>
  );
}
