<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { studio_api, type StudioItem } from '@/api_factory/modules/studio'
import { useUser } from '@/composables/modules/auth/user'
import { useCustomToast } from '@/composables/core/useCustomToast'
import { useSingleUploadFile } from '@/composables/core/useSingleUpload'

definePageMeta({ layout: 'dashboard', middleware: 'auth', permission: 'studio:read' })
const route = useRoute()
const { user } = useUser()
const { showToast } = useCustomToast()
const { singleUploadFile, loading: uploading } = useSingleUploadFile()
const item = ref<StudioItem | null>(null)
const messages = ref<any[]>([])
const loading = ref(true)
const posting = ref(false)
const newTitle = ref('')
const newBody = ref('')
const newMedia = ref('')
const replyDrafts = ref<Record<string, string>>({})
const replyMedia = ref<Record<string, string>>({})
const fileInput = ref<HTMLInputElement | null>(null)

const name = computed(() => `${user.value?.firstName || ''} ${user.value?.lastName || ''}`.trim() || 'MedLabConvo')
const email = computed(() => user.value?.email || '')
const threads = computed(() => messages.value.filter(m => !m.parentId))
const repliesFor = (id: string) => messages.value.filter(m => m.parentId === id)

const load = async () => {
  loading.value = true
  try {
    const [itemRes, messagesRes] = await Promise.all([
      studio_api.$_get_item(String(route.params.id)),
      studio_api.$_get_messages(String(route.params.id)),
    ])
    item.value = itemRes.data
    messages.value = messagesRes.data || []
  } finally { loading.value = false }
}

const uploadMedia = async (event: Event, target: 'thread' | 'reply', replyId = '') => {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  const res = await singleUploadFile(file)
  if (res?.url) {
    if (target === 'thread') newMedia.value = res.url
    else replyMedia.value[replyId] = res.url
  }
  if (fileInput.value) fileInput.value.value = ''
}

const postThread = async () => {
  if (!item.value?._id || !newTitle.value.trim() || !newBody.value.trim()) return
  posting.value = true
  try {
    const res = await studio_api.$_add_message(item.value._id, { name: name.value, email: email.value, title: newTitle.value.trim(), body: newBody.value.trim(), mediaUrl: newMedia.value })
    messages.value.push(res.data)
    newTitle.value = ''; newBody.value = ''; newMedia.value = ''
  } catch (error: any) {
    showToast({ title: 'Could not post', message: error?.response?.data?.message || 'Try again.', toastType: 'error' })
  } finally { posting.value = false }
}

const postReply = async (threadId: string) => {
  if (!item.value?._id || !replyDrafts.value[threadId]?.trim()) return
  posting.value = true
  try {
    const res = await studio_api.$_add_message(item.value._id, { name: name.value, email: email.value, body: replyDrafts.value[threadId].trim(), parentId: threadId, mediaUrl: replyMedia.value[threadId] || '' })
    messages.value.push(res.data)
    replyDrafts.value[threadId] = ''
    replyMedia.value[threadId] = ''
  } finally { posting.value = false }
}

onMounted(load)
</script>

<template>
  <div class="space-y-5">
    <div class="flex items-center justify-between gap-3">
      <div>
        <NuxtLink to="/dashboard/chat" class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#27628C]">← Chat</NuxtLink>
        <h1 class="mt-1 text-2xl font-bold tracking-[-0.04em] text-slate-900">{{ item?.title || 'Chat' }}</h1>
        <p class="mt-1 text-[10px] text-slate-400">{{ item?.chatPermissions?.whoCanJoin === 'invited' ? 'Invited members' : 'All subscribers' }} · {{ threads.length }} threads</p>
      </div>
      <NuxtLink to="/dashboard/chat" class="btn btn-outline">All chats</NuxtLink>
    </div>

    <div v-if="loading" class="space-y-3"><div class="site-skeleton h-40" /><div class="site-skeleton h-40" /></div>
    <template v-else>
      <div class="rounded-2xl border border-slate-200 bg-white p-4">
        <div class="flex items-center gap-2"><Icon name="lucide:square-pen" class="h-4 w-4 text-[#27628C]" /><h2 class="text-[12px] font-bold text-slate-900">Start a new thread</h2></div>
        <input v-model="newTitle" class="input mt-3" placeholder="Thread title" />
        <textarea v-model="newBody" rows="3" class="textarea mt-2" placeholder="Start a new thread…" />
        <div class="mt-2 flex items-center justify-between"><div class="flex items-center gap-2"><button class="btn btn-outline" @click="fileInput?.click()"><Icon name="lucide:image-plus" class="h-3.5 w-3.5" />{{ uploading ? 'Uploading…' : 'Photo' }}</button><span v-if="newMedia" class="text-[9px] text-emerald-600">Photo attached</span></div><button class="btn btn-primary" :disabled="posting || !newTitle.trim() || !newBody.trim()" @click="postThread">{{ posting ? 'Posting…' : 'Post thread' }}</button></div>
        <input ref="fileInput" type="file" accept="image/*" class="hidden" @change="uploadMedia($event, 'thread')" />
      </div>

      <div v-if="threads.length" class="space-y-3">
        <article v-for="thread in threads" :key="thread._id" class="rounded-2xl border border-slate-200 bg-white p-5">
          <div class="flex items-start justify-between gap-3"><div><p class="text-[9px] font-bold uppercase tracking-[0.1em] text-[#27628C]">{{ thread.name }}</p><h2 class="mt-1 text-[14px] font-bold text-slate-900">{{ thread.title || 'Conversation' }}</h2></div><span class="text-[9px] text-slate-400">{{ new Date(thread.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }}</span></div>
          <p class="mt-2 whitespace-pre-line text-[11.5px] leading-6 text-slate-600">{{ thread.body }}</p>
          <img v-if="thread.mediaUrl" :src="thread.mediaUrl" alt="" class="mt-3 max-h-64 rounded-xl object-cover" />
          <div v-if="repliesFor(thread._id).length" class="mt-3 space-y-2 border-l-2 border-slate-100 pl-3">
            <div v-for="reply in repliesFor(thread._id)" :key="reply._id" class="rounded-lg bg-slate-50 px-3 py-2"><p class="text-[9px] font-bold text-slate-600">{{ reply.name }}</p><p class="mt-0.5 whitespace-pre-line text-[10.5px] leading-5 text-slate-500">{{ reply.body }}</p><img v-if="reply.mediaUrl" :src="reply.mediaUrl" alt="" class="mt-2 max-h-40 rounded-lg object-cover" /></div>
          </div>
          <div class="mt-3 flex items-center gap-2"><input v-model="replyDrafts[thread._id]" class="input !h-8 flex-1 !text-[10px]" placeholder="Reply to this thread…" @keyup.enter="postReply(thread._id)" /><button class="btn btn-primary !h-8 !px-3" :disabled="posting || !replyDrafts[thread._id]?.trim()" @click="postReply(thread._id)">Reply</button></div>
        </article>
      </div>
      <div v-else class="rounded-2xl border border-dashed border-slate-200 bg-white px-5 py-12 text-center"><p class="text-[12px] font-semibold text-slate-700">No threads yet.</p><p class="mt-1 text-[10px] text-slate-400">Start the first conversation above.</p></div>
    </template>
  </div>
</template>
