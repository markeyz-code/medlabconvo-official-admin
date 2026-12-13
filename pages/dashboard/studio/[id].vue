<script setup lang="ts">
import StudioItemEditor from '@/components/studio/StudioItemEditor.vue'
import { studio_api, type StudioItem } from '@/api_factory/modules/studio'
definePageMeta({ layout: 'dashboard', middleware: 'auth', permission: 'studio:update' })
const route = useRoute()
const item = ref<StudioItem | null>(null)
const loading = ref(true)
onMounted(async () => {
  try {
    const res = await studio_api.$_get_item(String(route.params.id))
    item.value = res.data
  } finally { loading.value = false }
})
</script>
<template>
  <div v-if="loading" class="p-10 text-center text-sm text-slate-400">Loading…</div>
  <StudioItemEditor v-else-if="item" :item="item" :type="item.type" @cancel="$router.push('/dashboard/studio')" />
</template>
