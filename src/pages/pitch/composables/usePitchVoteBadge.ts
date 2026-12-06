/**
 * 待投票角标。
 * 区块链端不再调用 tg-boot：链上「投票」页自己读合约状态，
 * 顶栏不再展示后台待投票数，保留接口形状避免调用方改动。
 */
export function usePitchVoteBadge() {
  const voteBadge = ref(0)

  async function refreshVoteBadge(): Promise<void> {
    voteBadge.value = 0
  }

  onMounted(() => {
    void refreshVoteBadge()
  })

  onShow(() => {
    void refreshVoteBadge()
  })

  return { voteBadge, refreshVoteBadge }
}
