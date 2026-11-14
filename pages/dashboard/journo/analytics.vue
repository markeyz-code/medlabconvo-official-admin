<script setup lang="ts">
import ConvoStudioHeader from '@/components/convostack/ConvoStudioHeader.vue'
import ConvoAnalytics from '@/components/convostack/ConvoAnalytics.vue'

definePageMeta({
  layout: 'dashboard',
  middleware: 'auth',
  permission: 'convostack:read',
})
</script>

<template>
  <div class="space-y-5">
    <ConvoStudioHeader active="analytics" />
    <ConvoAnalytics />
  </div>
</template>
