const { TronWeb } = require('tronweb');
const origFetch = global.fetch;
global.fetch = async (url, opts) => {
  try {
    const res = await origFetch(url, opts);
    if (!res.ok) console.log('HTTP FAIL', res.status, String(url), (opts && opts.method) || 'GET');
    return res;
  } catch (e) { console.log('FETCH ERR', String(url), e.message); throw e; }
};
(async () => {
  const from = 'TPL66VK2gCXNCD7EJg9pgJRfqcRazjhUZY';
  const to = 'TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7';
  const tw = new TronWeb({ fullHost: 'http://127.0.0.1:9090', privateKey: 'da146374a75310b9666e834ee4ad0866d6f4035967bfc76217c5a495fff9f0d0' });
  try {
    const tx = await tw.transactionBuilder.sendTrx(to, 1000000, from);
    console.log('built tx:', tx.txID);
  } catch (e) {
    console.log('BUILD ERR:', e.message);
    console.log((e.response && e.response.status) || '', (e.config && e.config.url) || '');
  }
})();
