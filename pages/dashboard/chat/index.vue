<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { studio_api, type StudioItem } from '@/api_factory/modules/studio'
import { useCustomToast } from '@/composables/core/useCustomToast'

definePageMeta({ layout: 'dashboard', middleware: 'auth', permission: 'studio:read' })
const { showToast } = useCustomToast()
const route = useRoute()
const items = ref<StudioItem[]>([])
const loading = ref(true)
const showCreate = ref(false)
const saving = ref(false)
const showSettings = ref(false)
const selected = ref<StudioItem | null>(null)
const form = ref({
  title: '',
  whoCanJoin: 'all_subscribers',
  whoCanStart: 'all_subscribers',
  whoCanReply: 'all_subscribers',
  allowMedia: true,
})

const chats = computed(() => items.value.filter(item => item.type === 'chat'))
const load = async () => {
  loading.value = true
  try {
    const res = await studio_api.$_get_items()
    items.value = res.data || []
  } finally { loading.value = false }
}
const resetForm = () => { form.value = { title: '', whoCanJoin: 'all_subscribers', whoCanStart: 'all_subscribers', whoCanReply: 'all_subscribers', allowMedia: true } }
const createChat = async () => {
  if (!form.value.title.trim()) return
  saving.value = true
  try {
    await studio_api.$_create_item({
      type: 'chat',
      title: form.value.title.trim(),
      status: 'published',
      body: '',
      chatPermissions: {
        whoCanJoin: form.value.whoCanJoin,
        whoCanStart: form.value.whoCanStart,
        whoCanReply: form.value.whoCanReply,
        allowMedia: form.value.allowMedia,
      },
    } as any)
    showToast({ title: 'Chat created', message: 'Your group chat is ready.', toastType: 'success' })
    showCreate.value = false
    resetForm()
    await load()
  } catch (error: any) {
    showToast({ title: 'Could not create chat', message: error?.response?.data?.message || 'Try again.', toastType: 'error' })
  } finally { saving.value = false }
}
const openSettings = (chat: StudioItem) => {
  selected.value = chat
  form.value = {
    title: chat.title,
    whoCanJoin: chat.chatPermissions?.whoCanJoin || 'all_subscribers',
    whoCanStart: chat.chatPermissions?.whoCanStart || 'all_subscribers',
    whoCanReply: chat.chatPermissions?.whoCanReply || 'all_subscribers',
    allowMedia: chat.chatPermissions?.allowMedia !== false,
  }
  showSettings.value = true
}
const saveSettings = async () => {
  if (!selected.value?._id) return
  saving.value = true
  try {
    await studio_api.$_update_item(selected.value._id, {
      title: form.value.title,
      chatPermissions: {
        whoCanJoin: form.value.whoCanJoin,
        whoCanStart: form.value.whoCanStart,
        whoCanReply: form.value.whoCanReply,
        allowMedia: form.value.allowMedia,
      },
    } as any)
    showToast({ title: 'Chat updated', message: 'Group settings saved.', toastType: 'success' })
    showSettings.value = false
    await load()
  } finally { saving.value = false }
}
onMounted(() => { load(); if (route.query.create) showCreate.value = true })
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-[9px] font-bold uppercase tracking-[0.16em] text-[#27628C]">Chat</p>
        <h1 class="mt-1 text-2xl font-bold tracking-[-0.04em] text-slate-900">Start conversations that stay.</h1>
        <p class="mt-1 text-xs text-slate-500">Create a group chat, let your audience start threads and keep the discussion inside MedLabConvo.</p>
      </div>
      <button class="btn btn-primary" @click="showCreate = true"><Icon name="lucide:plus" class="h-4 w-4" />New group chat</button>
    </div>

    <div v-if="loading" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"><div v-for="i in 3" :key="i" class="site-skeleton h-40" /></div>
    <div v-else-if="chats.length" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <div v-for="chat in chats" :key="chat._id" class="rounded-2xl border border-slate-200 bg-white p-5">
        <div class="flex items-start justify-between gap-2">
          <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-[#27628C]/10 text-[#27628C]"><Icon name="lucide:messages-square" class="h-5 w-5" /></div>
          <button class="text-slate-400 hover:text-slate-700" title="Chat settings" @click="openSettings(chat)"><Icon name="lucide:more-horizontal" class="h-4 w-4" /></button>
        </div>
        <h2 class="mt-4 text-[15px] font-bold text-slate-900">{{ chat.title }}</h2>
        <p class="mt-1 text-[10px] text-slate-400">{{ chat.status === 'published' ? 'Open to subscribers' : chat.status }}</p>
        <div class="mt-4 flex items-center justify-between">
          <NuxtLink :to="`/dashboard/chat/${chat._id}`" class="text-[10.5px] font-bold text-[#27628C]">Open chat →</NuxtLink>
          <span class="text-[9px] text-slate-400">{{ chat.participants?.length || 0 }} participants</span>
        </div>
      </div>
    </div>
    <AdminEmptyState v-else icon="lucide:messages-square" title="No group chats yet" description="Create a group chat for your subscribers, contributors or team." />

    <div v-if="showCreate" class="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 p-4">
      <div class="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
        <div class="flex items-center justify-between"><h2 class="text-base font-bold text-slate-900">New group chat</h2><button class="text-slate-400" @click="showCreate = false"><Icon name="lucide:x" class="h-4 w-4" /></button></div>
        <label class="field-label mt-4">Group name</label>
        <input v-model="form.title" class="input" placeholder="Add a name" />
        <p class="mt-4 text-[9px] font-bold uppercase tracking-[0.1em] text-slate-400">Permissions</p>
        <div class="mt-2 space-y-2">
          <label class="flex items-center justify-between gap-2 text-[10px] text-slate-600">Who can join<select v-model="form.whoCanJoin" class="input !h-8 !w-40"><option value="all_subscribers">All subscribers</option><option value="invited">Invited only</option></select></label>
          <label class="flex items-center justify-between gap-2 text-[10px] text-slate-600">Who can start threads<select v-model="form.whoCanStart" class="input !h-8 !w-40"><option value="all_subscribers">All subscribers</option><option value="contributors">Contributors</option><option value="host">Only me</option></select></label>
          <label class="flex items-center justify-between gap-2 text-[10px] text-slate-600">Who can reply<select v-model="form.whoCanReply" class="input !h-8 !w-40"><option value="all_subscribers">All subscribers</option><option value="contributors">Contributors</option><option value="host">Only me</option></select></label>
        </div>
        <button type="button" class="mt-3 flex w-full items-center justify-between text-[10px] text-slate-600" @click="form.allowMedia = !form.allowMedia"><span>Allow photos and videos</span><span class="flex h-4 w-7 items-center rounded-full p-0.5" :class="form.allowMedia ? 'bg-[#27628C]' : 'bg-slate-200'"><span class="h-3 w-3 rounded-full bg-white transition-transform" :class="form.allowMedia ? 'translate-x-3' : ''" /></span></button>
        <button class="btn btn-primary mt-4 w-full" :disabled="saving || !form.title.trim()" @click="createChat">{{ saving ? 'Creating…' : 'Create' }}</button>
      </div>
    </div>

    <div v-if="showSettings" class="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/45 p-4">
      <div class="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
        <div class="flex items-center justify-between"><h2 class="text-base font-bold text-slate-900">Edit chat</h2><button class="text-slate-400" @click="showSettings = false"><Icon name="lucide:x" class="h-4 w-4" /></button></div>
        <label class="field-label mt-4">Group name</label>
        <input v-model="form.title" class="input" />
        <div class="mt-3 grid grid-cols-2 gap-2">
          <div><label class="field-label">Who can join</label><select v-model="form.whoCanJoin" class="input"><option value="all_subscribers">All subscribers</option><option value="invited">Invited only</option></select></div>
          <div><label class="field-label">Who can reply</label><select v-model="form.whoCanReply" class="input"><option value="all_subscribers">All subscribers</option><option value="contributors">Contributors</option><option value="host">Only me</option></select></div>
        </div>
        <button class="btn btn-primary mt-4 w-full" :disabled="saving" @click="saveSettings">{{ saving ? 'Saving…' : 'Save changes' }}</button>
      </div>
    </div>
  </div>
</template>
