/**
 * 本机 Quickstart 在 19090。TronLink 签名前会 POST
 * /wallet/getblock 和 /walletsolidity/getblock，Quickstart 这两个路径返回 405，
 * 钱包把失败收成 “Invalid transaction provided”，签名窗不会出现。
 * 本进程占 9090，把这两种查询改写成 Quickstart 能回答的接口，其余原样转发。
 */
import http from 'node:http'

const TARGET_HOST = '127.0.0.1'
const TARGET_PORT = Number(process.env.QUICKSTART_PORT || 19090)
const PORT = Number(process.env.COMPAT_PORT || 9090)

function rewriteGetBlock(pathname, raw) {
  let body = {}
  try {
    body = raw ? JSON.parse(raw) : {}
  }
  catch {
    body = {}
  }
  const prefix = pathname.startsWith('/walletsolidity/') ? '/walletsolidity' : '/wallet'
  const id = body.id_or_num
  if (id != null && String(id) !== '') {
    const text = String(id)
    if (/^[0-9a-fA-F]{64}$/.test(text))
      return { path: `${prefix}/getblockbyid`, body: JSON.stringify({ value: text }) }
    return { path: `${prefix}/getblockbynum`, body: JSON.stringify({ num: Number(text) }) }
  }
  return { path: `${prefix}/getnowblock`, body: '{}' }
}

function isGetBlock(method, pathname) {
  return method === 'POST' && (pathname === '/wallet/getblock' || pathname === '/walletsolidity/getblock')
}

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
}

http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, cors)
    res.end()
    return
  }
  const chunks = []
  req.on('data', chunk => chunks.push(chunk))
  req.on('end', () => {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    let path = `${url.pathname}${url.search}`
    let body = Buffer.concat(chunks)
    let method = req.method || 'GET'
    // TronLink 用 GET / 判断节点是否在线，要求返回里带 blockID。
    if (method === 'GET' && (url.pathname === '/' || url.pathname === '')) {
      path = '/wallet/getnowblock'
      body = Buffer.from('{}')
      method = 'POST'
    }
    if (isGetBlock(method, url.pathname)) {
      const next = rewriteGetBlock(url.pathname, body.toString('utf8'))
      path = next.path
      body = Buffer.from(next.body)
      method = 'POST'
    }
    const headers = { ...req.headers, host: `${TARGET_HOST}:${TARGET_PORT}` }
    headers['content-type'] = 'application/json'
    headers['content-length'] = String(body.length)
    const upstream = http.request({
      host: TARGET_HOST,
      port: TARGET_PORT,
      path,
      method,
      headers,
    }, (up) => {
      const responseHeaders = { ...up.headers, ...cors }
      if (!responseHeaders['content-type'])
        responseHeaders['content-type'] = 'application/json'
      res.writeHead(up.statusCode || 502, responseHeaders)
      up.pipe(res)
    })
    upstream.on('error', (error) => {
      if (!res.headersSent)
        res.writeHead(502, { 'content-type': 'application/json', ...cors })
      res.end(JSON.stringify({ error: error.message }))
    })
    if (body.length)
      upstream.write(body)
    upstream.end()
  })
}).listen(PORT, '127.0.0.1', () => {
  console.log(`tron proxy http://127.0.0.1:${PORT} -> ${TARGET_HOST}:${TARGET_PORT}`)
})
