<script setup lang="ts">
import { ref, computed, nextTick } from 'vue'
import { studio_api } from '@/api_factory/modules/studio'
import { useUser } from '@/composables/modules/auth/user'
import { useCustomToast } from '@/composables/core/useCustomToast'
import { useSingleUploadFile } from '@/composables/core/useSingleUpload'

definePageMeta({ layout: 'dashboard', middleware: 'auth', permission: 'studio:create' })
const router = useRouter()
const { user } = useUser()
const { showToast } = useCustomToast()
const { singleUploadFile, loading: uploading } = useSingleUploadFile()
const text = ref('')
const image = ref('')
const videoUrl = ref('')
const posting = ref(false)
const showEmoji = ref(false)
const imageInput = ref<HTMLInputElement | null>(null)
const textarea = ref<HTMLTextAreaElement | null>(null)
const name = computed(() => `${user.value?.firstName || ''} ${user.value?.lastName || ''}`.trim() || 'MedLabConvo')
const initial = computed(() => name.value.charAt(0).toUpperCase())
const canPost = computed(() => text.value.trim().length > 0 && !posting.value)
const emojis = ['👋', '🧪', '🔬', '💡', '📚', '🎉', '❤️', '👏', '🚀', '✨', '🧬', '💬']

const autosize = () => nextTick(() => {
  if (!textarea.value) return
  textarea.value.style.height = 'auto'
  textarea.value.style.height = `${Math.min(240, textarea.value.scrollHeight)}px`
})

const addEmoji = (emoji: string) => {
  text.value += emoji
  showEmoji.value = false
  autosize()
}

const uploadImage = async (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  const res = await singleUploadFile(file)
  if (res?.url) image.value = res.url
  if (imageInput.value) imageInput.value.value = ''
}

const addVideo = () => {
  const url = window.prompt('Paste a video URL')
  if (url) videoUrl.value = url
}

const post = async (status: 'published' | 'draft' = 'published') => {
  if (!text.value.trim() && status === 'published') return
  posting.value = true
  const body = text.value.trim()
  const firstLine = body.split('\n')[0].replace(/[#*_>`]/g, '').trim()
  try {
    await studio_api.$_create_item({
      type: 'note',
      title: (firstLine || 'A note from MedLabConvo').slice(0, 90),
      body,
      coverImage: image.value || undefined,
      mediaUrl: videoUrl.value || undefined,
      status,
      participants: [name.value],
    } as any)
    showToast({ title: status === 'draft' ? 'Saved as draft' : 'Note posted', message: status === 'draft' ? 'Find it in Studio.' : 'Your note is live.', toastType: 'success' })
    router.push('/dashboard/studio')
  } catch (error: any) {
    showToast({ title: 'Could not post', message: error?.response?.data?.message || 'Try again.', toastType: 'error' })
  } finally { posting.value = false }
}
</script>

<template>
  <div class="fixed inset-0 z-[100] flex items-center justify-center bg-[#08090b]/80 p-4 backdrop-blur-sm">
    <div class="w-full max-w-[560px] overflow-hidden rounded-2xl border border-white/10 bg-[#1b1c20] text-white shadow-2xl">
      <div class="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <p class="text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">Drafts</p>
        <button class="text-white/40 hover:text-white" title="Close" @click="router.push('/dashboard/studio')"><Icon name="lucide:x" class="h-4 w-4" /></button>
      </div>
      <div class="flex items-center gap-3 px-4 pt-4">
        <span class="flex h-9 w-9 items-center justify-center rounded-full bg-[#DE6129] text-[12px] font-bold">{{ initial }}</span>
        <div><p class="text-[11px] font-semibold">{{ name }}</p><p class="text-[9px] text-white/35">What's on your mind?</p></div>
      </div>
      <textarea ref="textarea" v-model="text" rows="6" maxlength="1200" class="mt-3 w-full resize-none bg-transparent px-4 text-[15px] leading-7 text-white outline-none placeholder:text-white/30" placeholder="What's on your mind?" @input="autosize" />

      <div v-if="image" class="relative mx-4 mb-3 overflow-hidden rounded-xl border border-white/10"><img :src="image" alt="" class="max-h-64 w-full object-cover" /><button class="absolute right-2 top-2 rounded-full bg-black/60 p-1 text-white/70" @click="image = ''"><Icon name="lucide:x" class="h-3.5 w-3.5" /></button></div>
      <div v-if="videoUrl" class="mx-4 mb-3 flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[10px] text-white/60"><Icon name="lucide:video" class="h-4 w-4 text-[#DE6129]" /><span class="truncate">{{ videoUrl }}</span><button class="ml-auto text-white/40" @click="videoUrl = ''"><Icon name="lucide:x" class="h-3.5 w-3.5" /></button></div>

      <div class="relative flex items-center gap-1 border-t border-white/10 px-4 py-2.5 text-white/50">
        <button class="composer-icon" title="Image" :disabled="uploading" @click="imageInput?.click()"><Icon :name="uploading ? 'lucide:loader-2' : 'lucide:image'" class="h-4 w-4" :class="{ 'animate-spin': uploading }" /></button>
        <button class="composer-icon" title="Video" @click="addVideo"><Icon name="lucide:video" class="h-4 w-4" /></button>
        <button class="composer-icon" title="Emoji" @click="showEmoji = !showEmoji"><Icon name="lucide:smile" class="h-4 w-4" /></button>
        <span class="ml-auto text-[9px] text-white/25">{{ text.length }}/1200</span>
        <div v-if="showEmoji" class="absolute bottom-14 left-4 z-10 grid grid-cols-6 gap-1 rounded-lg border border-white/10 bg-[#26272b] p-2 shadow-xl">
          <button v-for="emoji in emojis" :key="emoji" class="flex h-8 w-8 items-center justify-center rounded text-lg hover:bg-white/10" @click="addEmoji(emoji)">{{ emoji }}</button>
        </div>
      </div>
      <div class="flex items-center justify-between gap-2 border-t border-white/10 px-4 py-3">
        <button class="text-[10px] font-semibold text-white/40 hover:text-white/70" :disabled="posting" @click="post('draft')">Save draft</button>
        <div class="flex items-center gap-2"><button class="h-9 rounded-md bg-white/10 px-4 text-[10px] font-semibold text-white/70" @click="router.push('/dashboard/studio')">Cancel</button><button class="h-9 rounded-md bg-[#DE6129] px-4 text-[10px] font-bold disabled:opacity-40" :disabled="!canPost" @click="post()">{{ posting ? 'Posting…' : 'Post' }}</button></div>
      </div>
    </div>
    <input ref="imageInput" type="file" accept="image/*" class="hidden" @change="uploadImage" />
  </div>
</template>

<style scoped>
.composer-icon { display: flex; height: 30px; width: 30px; align-items: center; justify-content: center; border-radius: 6px; }
.composer-icon:hover { background: rgba(255,255,255,0.08); color: #fff; }
</style>
