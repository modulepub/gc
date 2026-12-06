/**
 * 邀请/推荐：分享链路携带 userReferenceCode，访客打开后写入本地缓存直至被新链接覆盖或存储不可用。
 */

import { getQueryParam, parseQueryString, stringifyQuery } from '@/utils/queryString'

export const STORAGE_KEY_INBOUND_USER_REFERENCE_CODE = 'inbound_user_reference_code'
export const STORAGE_KEY_INBOUND_USER_REFERENCE_USER_CODE = 'inbound_user_reference_user_code'
export const STORAGE_KEY_INBOUND_MK_CODE = 'inbound_mk_code'

/** 微信小程序分享路径不要前导 `/` */
export function normalizeWeixinSharePath(path: string): string {
  const p = path.trim()
  return p.startsWith('/') ? p.slice(1) : p
}

function pickRawCodeFromRecord(query?: Record<string, unknown> | null): string {
  if (!query)
    return ''
  const raw
    = query.userReferenceCode
    ?? query.user_reference_code
    ?? query.referrerCode
  return String(raw ?? '').trim()
}

function pickRawUserCodeFromRecord(query?: Record<string, unknown> | null): string {
  if (!query)
    return ''
  const raw
    = query.userReferenceUserCode
    ?? query.user_reference_user_code
    ?? query.refUserCode
  return String(raw ?? '').trim()
}

function pickMkCodeFromRecord(query?: Record<string, unknown> | null): string {
  if (!query)
    return ''
  return String(query.mkCode ?? query.mk_code ?? '').trim()
}

export function persistInboundMkCodeFromQuery(query?: Record<string, unknown> | null): boolean {
  const mkCode = pickMkCodeFromRecord(query)
  if (!mkCode)
    return false
  try {
    uni.setStorageSync(STORAGE_KEY_INBOUND_MK_CODE, mkCode)
    return true
  }
  catch {
    return false
  }
}

export function getCachedInboundMkCode(): string {
  try {
    return String(uni.getStorageSync(STORAGE_KEY_INBOUND_MK_CODE) || '').trim()
  }
  catch {
    return ''
  }
}

/** 从页面 onLoad / App onLaunch query 读取推荐码 */
export function pickInboundUserReferenceCodeFromQuery(query?: Record<string, unknown> | null): string {
  return pickRawCodeFromRecord(query)
}

export function pickInboundUserReferenceUserCodeFromQuery(query?: Record<string, unknown> | null): string {
  return pickRawUserCodeFromRecord(query)
}

export function persistInboundUserReferenceCodeFromQuery(query?: Record<string, unknown> | null): boolean {
  const code = pickInboundUserReferenceCodeFromQuery(query)
  const userCode = pickInboundUserReferenceUserCodeFromQuery(query)
  let saved = false
  try {
    if (code) {
      uni.setStorageSync(STORAGE_KEY_INBOUND_USER_REFERENCE_CODE, code)
      saved = true
    }
    if (userCode) {
      uni.setStorageSync(STORAGE_KEY_INBOUND_USER_REFERENCE_USER_CODE, userCode)
      saved = true
    }
    if (persistInboundMkCodeFromQuery(query))
      saved = true
    return saved
  }
  catch {
    return false
  }
}

/** H5：从 URL（含 hash 后 query）解析并落库 */
export function persistInboundUserReferenceCodeFromBrowserLocation(): void {
  if (typeof window === 'undefined' || !window.location?.href)
    return
  try {
    const href = window.location.href
    const queryFromHref = href.includes('?') ? href.split('?').slice(1).join('?') : ''
    const queryPart = queryFromHref.split('#')[0]
    const hashPart = href.includes('#') ? href.split('#').slice(1).join('#') : ''
    const hashQueryPart = hashPart.includes('?') ? hashPart.split('?').slice(1).join('?') : ''
    const searchStr = [queryPart, hashQueryPart].filter(Boolean).join('&')
    if (!searchStr)
      return
    const code = getQueryParam(searchStr, 'userReferenceCode').trim()
    const refUserCode = getQueryParam(searchStr, 'userReferenceUserCode').trim()
    const mkCode = getQueryParam(searchStr, 'mkCode').trim()
    if (code)
      uni.setStorageSync(STORAGE_KEY_INBOUND_USER_REFERENCE_CODE, code)
    if (refUserCode)
      uni.setStorageSync(STORAGE_KEY_INBOUND_USER_REFERENCE_USER_CODE, refUserCode)
    if (mkCode)
      uni.setStorageSync(STORAGE_KEY_INBOUND_MK_CODE, mkCode)
  }
  catch {
    // 无法写入时静默失败（无法恢复则由业务侧兜底）
  }
}

export function getCachedInboundUserReferenceCode(): string {
  try {
    return String(uni.getStorageSync(STORAGE_KEY_INBOUND_USER_REFERENCE_CODE) || '').trim()
  }
  catch {
    return ''
  }
}

export function getCachedInboundUserReferenceUserCode(): string {
  try {
    return String(uni.getStorageSync(STORAGE_KEY_INBOUND_USER_REFERENCE_USER_CODE) || '').trim()
  }
  catch {
    return ''
  }
}

export interface IReferralQueryOpts {
  userReferenceCode?: string
  userReferenceUserCode?: string
}

/** 从完整 URL（含 hash 路由）解析并缓存推荐参数 */
export function persistInboundReferralFromUrl(url: string): boolean {
  const raw = String(url ?? '').trim()
  if (!raw)
    return false
  let searchStr = ''
  const hashIdx = raw.indexOf('#')
  const afterHash = hashIdx >= 0 ? raw.slice(hashIdx + 1) : ''
  const hashQ = afterHash.indexOf('?')
  if (hashQ >= 0)
    searchStr = afterHash.slice(hashQ + 1)
  if (!searchStr) {
    const qIdx = raw.indexOf('?')
    if (qIdx >= 0)
      searchStr = raw.slice(qIdx + 1).split('#')[0]
  }
  if (!searchStr)
    return false
  const params = parseQueryString(searchStr)
  return persistInboundUserReferenceCodeFromQuery(params as Record<string, unknown>)
}

/** 登录用户对外分享时应附带的 query（推荐码 + userCode） */
export function getSharerReferralOpts(
  hasLogin: boolean,
  userInfo: Record<string, unknown>,
): IReferralQueryOpts {
  const userReferenceCode = getSharerUserReferenceCodeIfLoggedIn(hasLogin, userInfo)
  const userReferenceUserCode = getSharerUserCodeIfLoggedIn(hasLogin, userInfo)
  return {
    ...(userReferenceCode ? { userReferenceCode } : {}),
    ...(userReferenceUserCode ? { userReferenceUserCode } : {}),
  }
}

/** 给 http(s) / hash 完整 URL 追加推荐参数 */
export function appendReferralToUrl(url: string, opts?: IReferralQueryOpts): string {
  const refCode = opts?.userReferenceCode?.trim()
  const refUserCode = opts?.userReferenceUserCode?.trim()
  if (!refCode && !refUserCode)
    return url
  const raw = String(url ?? '').trim()
  if (!raw)
    return raw

  const mergeQuery = (existing: string) => {
    const params = parseQueryString(existing)
    if (refCode)
      params.userReferenceCode = refCode
    if (refUserCode)
      params.userReferenceUserCode = refUserCode
    return stringifyQuery(params)
  }

  const hashIdx = raw.indexOf('#')
  if (hashIdx >= 0) {
    const base = raw.slice(0, hashIdx)
    const hashRest = raw.slice(hashIdx + 1)
    const hashQ = hashRest.indexOf('?')
    const hashPath = hashQ === -1 ? hashRest : hashRest.slice(0, hashQ)
    const nextQ = mergeQuery(hashQ === -1 ? '' : hashRest.slice(hashQ + 1))
    return nextQ ? `${base}#${hashPath}?${nextQ}` : `${base}#${hashPath}`
  }

  const qIdx = raw.indexOf('?')
  const base = qIdx === -1 ? raw : raw.slice(0, qIdx)
  const nextQ = mergeQuery(qIdx === -1 ? '' : raw.slice(qIdx + 1))
  return nextQ ? `${base}?${nextQ}` : base
}

/** 访客打开链接时，将 URL 内已带的推荐参数写入缓存 */
export function appendInboundReferralToUrl(url: string): string {
  persistInboundReferralFromUrl(url)
  return appendReferralToUrl(url, {
    userReferenceCode: getCachedInboundUserReferenceCode() || undefined,
    userReferenceUserCode: getCachedInboundUserReferenceUserCode() || undefined,
  })
}

/** 在给定站内路径（可含 query）上追加推荐码 / 分享人 userCode */
export function appendReferralQuery(pathWithoutLeadingSlash: string, opts?: IReferralQueryOpts): string {
  const refCode = opts?.userReferenceCode?.trim()
  const refUserCode = opts?.userReferenceUserCode?.trim()
  if (!refCode && !refUserCode)
    return pathWithoutLeadingSlash
  const trimmed = normalizeWeixinSharePath(pathWithoutLeadingSlash)
  const qIndex = trimmed.indexOf('?')
  const pathname = qIndex === -1 ? trimmed : trimmed.slice(0, qIndex)
  const rawQuery = qIndex === -1 ? '' : trimmed.slice(qIndex + 1)
  const params = parseQueryString(rawQuery)
  if (refCode)
    params.userReferenceCode = refCode
  if (refUserCode)
    params.userReferenceUserCode = refUserCode
  const next = stringifyQuery(params)
  return next ? `${pathname}?${next}` : pathname
}

/** @deprecated 使用 appendReferralQuery */
export function appendUserReferenceQuery(pathWithoutLeadingSlash: string, refCode?: string): string {
  return appendReferralQuery(pathWithoutLeadingSlash, { userReferenceCode: refCode })
}

export function getSharerUserReferenceCodeIfLoggedIn(
  hasLogin: boolean,
  userInfo: Record<string, unknown>,
): string {
  if (!hasLogin)
    return ''
  const code = String(
    userInfo.userReferenceCode
    ?? userInfo.user_reference_code
    ?? '',
  ).trim()
  return code
}

export function getSharerUserCodeIfLoggedIn(
  hasLogin: boolean,
  userInfo: Record<string, unknown>,
): string {
  if (!hasLogin)
    return ''
  return String(userInfo.userCode ?? userInfo.user_code ?? '').trim()
}

export function buildWxSharePathWithOptionalReferral(
  basePathWithQuery: string,
  hasLogin: boolean,
  userInfo: Record<string, unknown>,
): string {
  return normalizeWeixinSharePath(
    appendReferralQuery(basePathWithQuery, getSharerReferralOpts(hasLogin, userInfo)),
  )
}

/** H5 站内 path（如 `/pages/dating/h5/promote`）生成可分享 path */
export function buildShareableH5InnerPath(
  innerPath: string,
  hasLogin: boolean,
  userInfo: Record<string, unknown>,
): string {
  const trimmed = innerPath.trim().replace(/^h5:/i, '')
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  const pathKey = withSlash.startsWith('/') ? withSlash.slice(1) : withSlash
  return `/${appendReferralQuery(pathKey, getSharerReferralOpts(hasLogin, userInfo))}`
}

/**
 * 解析待提交的分享人 userCode：先读缓存，再从当前页 URL 解析（内嵌 H5 与小程序 storage 不互通，必须靠 URL）
 */
export function resolveInboundUserReferenceUserCode(): string {
  const cached = getCachedInboundUserReferenceUserCode()
  if (cached)
    return cached
  persistInboundUserReferenceCodeFromBrowserLocation()
  return getCachedInboundUserReferenceUserCode()
}

/** 登录/注册请求体附带分享人 userCode（仅首次注册由后端落库） */
export function enrichLoginFormWithInboundReferral<T extends { userReferenceUserCode?: string }>(form: T): T {
  const userReferenceUserCode = resolveInboundUserReferenceUserCode()
  if (!userReferenceUserCode)
    return form
  return {
    ...form,
    userReferenceUserCode,
  }
}

/** App / H5：复制与小程序一致的 path（便于人工转发）；可选拼接 Web 前缀 */
export function composeShareClipboardText(innerSharePathNormalized: string): string {
  const prefix = String(import.meta.env.VITE_SHARE_WEB_ENTRY || '').trim()
  // 前缀通常是可打开的 H5 落地页地址，不包含 path 时仅占位拼接
  if (!prefix)
    return innerSharePathNormalized
  const sep = prefix.includes('?') ? '&' : '?'
  return `${prefix.endsWith('/') ? prefix.slice(0, -1) : prefix}${sep}launchPath=${encodeURIComponent(innerSharePathNormalized)}`
}

export async function copyShareFallback(innerSharePathNormalized: string, titleHint = '卿卿'): Promise<boolean> {
  const text = composeShareClipboardText(innerSharePathNormalized)
  try {
    await new Promise<void>((resolve, reject) => {
      uni.setClipboardData({
        data: text,
        success: () => resolve(),
        fail: err => reject(err),
      })
    })
    uni.showToast({
      title: `${titleHint}链接已复制`,
      icon: 'none',
      duration: 2200,
    })
    return true
  }
  catch {
    uni.showToast({ title: '复制失败', icon: 'none' })
    return false
  }
}
