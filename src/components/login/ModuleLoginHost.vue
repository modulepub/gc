<script lang="ts" setup>
import { storeToRefs } from 'pinia'
import WalletLoginModal from './WalletLoginModal.vue'
import DappAccessModal from '@/components/dapp/DappAccessModal.vue'
import { useModuleLoginModalStore } from '@/utils/moduleAuth'
import { useDappAccessModalStore } from '@/pages/gcc/store/dappAccessModal'

defineOptions({ name: 'ModuleLoginHost' })

const modal = useModuleLoginModalStore()
const { visible } = storeToRefs(modal)
const dappModal = useDappAccessModalStore()
const { visible: dappVisible } = storeToRefs(dappModal)
</script>

<template>
  <WalletLoginModal v-if="visible" />
  <DappAccessModal v-if="dappVisible" />
</template>
