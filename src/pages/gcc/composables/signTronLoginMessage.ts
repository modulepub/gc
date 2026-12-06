/** TronLink 对登录挑战文案签名（H5） */
export async function signTronLoginMessage(message: string): Promise<string> {
  const text = String(message ?? '').trim()
  if (!text)
    throw new Error('待签名内容为空')

  // #ifdef H5
  const tw = (window as any).tronWeb
  if (!tw?.trx) {
    throw new Error('未检测到 TronLink，无法签名')
  }
  if (typeof tw.trx.signMessageV2 === 'function')
    return String(await tw.trx.signMessageV2(text))
  if (typeof tw.trx.signMessage === 'function')
    return String(await tw.trx.signMessage(text))
  throw new Error('当前 TronLink 不支持 signMessage，请升级扩展或 App')
  // #endif

  // #ifndef H5
  throw new Error('请在浏览器 H5 使用 TronLink 签名')
  // #endif
}
