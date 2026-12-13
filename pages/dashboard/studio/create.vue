<script setup lang="ts">
import StudioItemEditor from '@/components/studio/StudioItemEditor.vue'
import type { StudioType } from '@/api_factory/modules/studio'
definePageMeta({ layout: 'dashboard', middleware: 'auth', permission: 'studio:create' })
const route = useRoute()
const type = computed<StudioType>(() => {
  const value = String(route.query.type || 'note')
  return ['note', 'chat', 'live', 'recording'].includes(value) ? value as StudioType : 'note'
})
</script>
<template><StudioItemEditor :type="type" @cancel="$router.push('/dashboard/studio')" /></template>
