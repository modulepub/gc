/** 用户协议、隐私政策、会员服务协议（亲家模块内） */
export function openUserAgreement() {
  uni.navigateTo({ url: '/pages/pl/legal/user-agreement' })
}

export function openPrivacyPolicy() {
  uni.navigateTo({ url: '/pages/pl/legal/privacy-policy' })
}

export function openMemberAgreement() {
  uni.navigateTo({ url: '/pages/pl/legal/member-agreement' })
}
