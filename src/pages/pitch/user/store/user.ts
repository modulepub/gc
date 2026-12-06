import { defineStore } from 'pinia'
import { ref } from 'vue'

/**
 * 用户信息（纯本地）。
 * 区块链端不调用 tg-boot：身份来自 TronLink 钱包地址，不再拉取后台用户资料。
 */
export interface IUserInfo {
  userId?: number
  userCode?: string
  username?: string
  nickname?: string
  avatar?: string
  userRealName?: string
}

const DEFAULT_AVATAR = '/static/avatar-default.svg'

const userInfoState: IUserInfo = {
  userId: -1,
  userCode: '',
  username: '',
  nickname: '',
  avatar: DEFAULT_AVATAR,
  userRealName: '',
}

export const useUserStore = defineStore('pitch-user',
  () => {
    const userInfo = ref<IUserInfo>({ ...userInfoState })

    const normalizeUserInfo = (val: IUserInfo | Record<string, any>): IUserInfo => {
      const raw = val as Record<string, any>
      const normalizedUserCode = String(raw.userCode ?? raw.user_code ?? raw.code ?? '').trim()
      return {
        ...raw,
        userCode: normalizedUserCode,
        userId: Number(raw.userId ?? raw.id ?? -1),
        username: String(raw.username ?? raw.userName ?? ''),
        nickname: String(raw.nickname ?? raw.userNickName ?? raw.userRealName ?? raw.userName ?? ''),
        avatar: String(raw.avatar ?? raw.userAvatar ?? DEFAULT_AVATAR),
        userRealName: String(raw.userRealName ?? raw.user_real_name ?? ''),
      }
    }

    const setUserInfo = (val: IUserInfo | Record<string, any>) => {
      userInfo.value = normalizeUserInfo(val)
    }

    const setUserAvatar = (avatar: string) => {
      userInfo.value.avatar = avatar
    }

    const clearUserInfo = () => {
      userInfo.value = { ...userInfoState }
      uni.removeStorageSync('pitch-user')
    }

    /** 本地会话：没有后台资料可拉，直接返回当前内存中的用户信息 */
    const fetchUserInfo = async (): Promise<IUserInfo> => userInfo.value

    return {
      userInfo,
      clearUserInfo,
      fetchUserInfo,
      setUserInfo,
      setUserAvatar,
    }
  },
  {
    persist: true,
  },
)
