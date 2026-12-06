import { useEffect, useState } from 'react';
import { ArticleListItem, fetchArticle, fetchArticles } from '../portal/api';

export function ArticleFeed() {
  const [list, setList] = useState<ArticleListItem[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    fetchArticles()
      .then(setList)
      .catch((e) => setErr(e.message));
  }, []);

  const open = async (id: string) => {
    setOpenId(id);
    setBody('加载中…');
    try {
      const a = await fetchArticle(id);
      setBody(a.body);
    } catch (e) {
      setBody(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <section className="panel">
      <h2>社区动态（链下发布 · 署名服务公司）</h2>
      <p className="hint">文章由服务公司在运营台登录后发布，普通用户阅读时显示发布方公司名称。</p>
      {err && <p className="error">{err}</p>}
      {list.length === 0 && !err && <p className="hint">暂无动态，请服务公司登录后发布。</p>}
      {list.map((a) => (
        <div key={a.id} className="article-card">
          <strong>{a.title}</strong>
          <div className="article-meta">
            发布：<span className="badge proxy">{a.companyName}</span> · {new Date(a.createdAt).toLocaleString()}
          </div>
          <p>{a.summary}</p>
          <button type="button" className="primary" onClick={() => open(a.id)}>
            阅读全文
          </button>
          {openId === a.id && <div className="panel" style={{ marginTop: '0.5rem' }}>{body}</div>}
        </div>
      ))}
    </section>
  );
}
