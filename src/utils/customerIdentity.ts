/** 与后端约定：`cusIdentityAuthenticatedStatusCode === '1'` 表示已通过实名认证 */
export function isCustomerIdentityAuthenticated(
  info?: Record<string, unknown> | null,
): boolean {
  const code = String(
    info?.cusIdentityAuthenticatedStatusCode
    ?? info?.cus_identity_authenticated_status_code
    ?? '',
  ).trim()
  return code === '1'
}
