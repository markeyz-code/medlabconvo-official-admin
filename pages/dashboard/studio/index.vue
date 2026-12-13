<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { studio_api, type StudioItem, type StudioType } from '@/api_factory/modules/studio'

definePageMeta({ layout: 'dashboard', middleware: 'auth', permission: 'studio:read' })

const items = ref<StudioItem[]>([])
const loading = ref(true)
const active = ref<'all' | StudioType>('all')

const tabs: { key: 'all' | StudioType; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'note', label: 'Notes' },
  { key: 'chat', label: 'Chat threads' },
  { key: 'live', label: 'Live video' },
  { key: 'recording', label: 'Recordings' },
]

const filtered = computed(() => active.value === 'all' ? items.value : items.value.filter(item => item.type === active.value))
const typeLabel: Record<string, string> = { note: 'Note', chat: 'Chat thread', live: 'Live video', recording: 'Recording', podcast: 'Podcast', video: 'Video' }
const statusClass = (status?: string) => status === 'published' || status === 'live' ? 'bg-emerald-50 text-emerald-700' : status === 'scheduled' ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-700'

const load = async () => {
  loading.value = true
  try {
    const res = await studio_api.$_get_items()
    items.value = res.data || []
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-[9px] font-bold uppercase tracking-[0.16em] text-[#27628C]">Studio</p>
        <h1 class="mt-1 text-2xl font-bold tracking-[-0.04em] text-slate-900">More ways to publish.</h1>
        <p class="mt-1 text-xs text-slate-500">Notes, conversations, live sessions and recordings — without leaving MedLabConvo.</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <NuxtLink to="/dashboard/studio/note" class="btn btn-outline">New note</NuxtLink>
        <NuxtLink to="/dashboard/chat?create=1" class="btn btn-outline">New thread</NuxtLink>
        <NuxtLink to="/dashboard/studio/create?type=live" class="btn btn-primary">Schedule live</NuxtLink>
        <NuxtLink to="/dashboard/studio/live-studio" class="btn btn-primary">Live studio</NuxtLink>
        <NuxtLink to="/dashboard/studio/recording" class="btn btn-outline">Upload recording</NuxtLink>
      </div>
    </div>

    <div class="flex flex-wrap gap-1 border-b border-slate-200 pb-px">
      <button v-for="tab in tabs" :key="tab.key" class="px-3 py-2 text-[11px] font-semibold" :class="active === tab.key ? 'text-[#27628C] border-b-2 border-[#27628C]' : 'text-slate-400'" @click="active = tab.key">{{ tab.label }}</button>
    </div>

    <div v-if="loading" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <div v-for="i in 6" :key="i" class="site-skeleton h-44" />
    </div>
    <div v-else-if="filtered.length" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <NuxtLink v-for="item in filtered" :key="item._id" :to="`/dashboard/studio/${item._id}`" class="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-[#27628C]/30">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">{{ typeLabel[item.type] }}</span>
          <span class="rounded-full px-2 py-0.5 text-[8px] font-bold uppercase" :class="statusClass(item.status)">{{ item.status }}</span>
        </div>
        <h2 class="mt-3 line-clamp-2 text-sm font-bold text-slate-900">{{ item.title }}</h2>
        <p class="mt-1 line-clamp-2 text-[10.5px] leading-5 text-slate-500">{{ item.body || 'No description yet.' }}</p>
        <p class="mt-3 text-[9px] text-slate-400">{{ item.publishedAt || item.scheduledAt ? new Date(item.publishedAt || item.scheduledAt || '').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Draft' }}</p>
      </NuxtLink>
    </div>
    <AdminEmptyState v-else icon="lucide:layers" title="Nothing here yet" description="Create a note, start a thread, schedule a live session or record something." />
  </div>
</template>
