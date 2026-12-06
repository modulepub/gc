/**
 * TronLink 签名前会 POST wallet/getblock 和 walletsolidity/getblock。
 * Quickstart 这两个接口只接受别的路径，405 会被钱包收成
 * “Invalid transaction provided”，签名窗不会出现。
 * 本进程占 9090，把这两种查询改写成 Quickstart 能回答的接口，其余原样转发。
 *
 * 真正的节点在 QUICKSTART_PORT（默认 19090）。
 */
import http from 'node:http'

const LISTEN_PORT = Number(process.env.COMPAT_PORT || 9090)
const TARGET_PORT = Number(process.env.QUICKSTART_PORT || 19090)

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
  if (method !== 'POST')
    return false
  if (pathname !== '/wallet/getblock' && pathname !== '/walletsolidity/getblock')
    return false
  return true
}

const server = http.createServer((req, res) => {
  const chunks = []
  req.on('data', chunk => chunks.push(chunk))
  req.on('end', () => {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    let path = `${url.pathname}${url.search}`
    let body = Buffer.concat(chunks)
    let method = req.method || 'GET'
    // TronLink 用 GET / 判断节点是否在线，要求返回里带 blockID。
    // Quickstart 的首页只是一句欢迎语，钱包就会把节点标红，余额显示成 0。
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
    const headers = { ...req.headers, host: `127.0.0.1:${TARGET_PORT}` }
    headers['content-type'] = 'application/json'
    headers['content-length'] = String(body.length)
    const upstream = http.request({
      hostname: '127.0.0.1',
      port: TARGET_PORT,
      path,
      method,
      headers,
    }, response => {
      const responseHeaders = { ...response.headers }
      if (!responseHeaders['content-type'])
        responseHeaders['content-type'] = 'application/json'
      res.writeHead(response.statusCode || 502, responseHeaders)
      response.pipe(res)
    })
    upstream.on('error', (error) => {
      if (!res.headersSent)
        res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' })
      res.end(error.message)
    })
    if (body.length)
      upstream.write(body)
    upstream.end()
  })
})

server.listen(LISTEN_PORT, '127.0.0.1', () => {
  console.log(`quickstart compat proxy http://127.0.0.1:${LISTEN_PORT} -> ${TARGET_PORT}`)
})
