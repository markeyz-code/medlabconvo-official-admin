<script setup lang="ts">
import { ref, computed, onBeforeUnmount } from 'vue'
import { studio_api } from '@/api_factory/modules/studio'
import { useUser } from '@/composables/modules/auth/user'
import { useCustomToast } from '@/composables/core/useCustomToast'
import { useSingleUploadFile } from '@/composables/core/useSingleUpload'
import { upload_api } from '@/api_factory/core/upload'
import RichTextEditor from '@/components/convostack/RichTextEditor.vue'
import SelectInput from '@/components/ui/SelectInput.vue'

definePageMeta({ layout: 'dashboard', middleware: 'auth', permission: 'studio:create' })
const route = useRoute()
const router = useRouter()
const { user } = useUser()
const { showToast } = useCustomToast()
const { singleUploadFile } = useSingleUploadFile()
const uploading = ref(false)
const type = computed<'podcast' | 'video'>(() => route.query.type === 'video' ? 'video' : 'podcast')
const label = computed(() => type.value === 'podcast' ? 'Podcast' : 'Video')
const title = ref('')
const subtitle = ref('')
const body = ref('')
const coverImage = ref('')
const mediaUrl = ref('')
const tags = ref('')
const status = ref<'draft' | 'published'>('draft')
const saving = ref(false)
const recording = ref(false)
const recorderMode = ref<'audio' | 'video'>('audio')
const recordingSeconds = ref(0)
const previewOpen = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
const coverInput = ref<HTMLInputElement | null>(null)
let stream: MediaStream | null = null
let recorder: MediaRecorder | null = null
let chunks: BlobPart[] = []
let timer: ReturnType<typeof setInterval> | null = null

const author = computed(() => `${user.value?.firstName || ''} ${user.value?.lastName || ''}`.trim() || 'MedLabConvo Editorial')
const isAudio = computed(() => type.value === 'podcast' || /\.(mp3|wav|m4a|aac|ogg)(\?|$)/i.test(mediaUrl.value))

const upload = async (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  if (file.size > 100 * 1024 * 1024) {
    showToast({ title: 'File too large', message: 'Keep uploads under 100MB.', toastType: 'error' })
    return
  }
  uploading.value = true
  try {
    const formData = new FormData(); formData.append('file', file)
    const res = await upload_api.$_upload_media(formData)
    if (res.data?.url) mediaUrl.value = res.data.url
  } catch { showToast({ title: 'Upload failed', message: 'Could not upload this media file.', toastType: 'error' }) } finally { uploading.value = false }
  if (fileInput.value) fileInput.value.value = ''
}
const uploadCover = async (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  const res = await singleUploadFile(file)
  if (res?.url) coverImage.value = res.url
  if (coverInput.value) coverInput.value.value = ''
}
const startRecording = async (mode: 'audio' | 'video') => {
  recorderMode.value = mode
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: mode === 'video' })
    chunks = []
    recorder = new MediaRecorder(stream)
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
    recorder.onstop = async () => {
      const blob = new Blob(chunks, { type: mode === 'video' ? 'video/webm' : 'audio/webm' })
      stream?.getTracks().forEach(t => t.stop()); stream = null
      if (blob.size > 100 * 1024 * 1024) {
        showToast({ title: 'Recording too large', message: 'Keep the recording under 100MB.', toastType: 'error' })
        return
      }
      const file = new File([blob], `studio-${Date.now()}.webm`, { type: blob.type })
      uploading.value = true
      try {
        const formData = new FormData(); formData.append('file', file)
        const res = await upload_api.$_upload_media(formData)
        if (res.data?.url) mediaUrl.value = res.data.url
      } catch { showToast({ title: 'Upload failed', message: 'Could not upload the recording.', toastType: 'error' }) } finally { uploading.value = false }
    }
    recorder.start(1000)
    recording.value = true
    recordingSeconds.value = 0
    timer = setInterval(() => { recordingSeconds.value += 1 }, 1000)
  } catch {
    showToast({ title: 'Permission denied', message: 'Allow microphone and camera access to record.', toastType: 'error' })
  }
}
const stopRecording = () => {
  recorder?.stop()
  recording.value = false
  if (timer) clearInterval(timer)
  timer = null
}
const save = async (next: 'draft' | 'published') => {
  if (!title.value.trim()) {
    showToast({ title: 'Title required', message: 'Give this episode a title.', toastType: 'error' })
    return
  }
  saving.value = true
  try {
    await studio_api.$_create_item({
      type: type.value,
      title: title.value.trim(),
      subtitle: subtitle.value.trim(),
      body: body.value,
      coverImage: coverImage.value || undefined,
      mediaUrl: mediaUrl.value || undefined,
      status: next,
      participants: [author.value],
      tags: tags.value.split(',').map(t => t.trim()).filter(Boolean),
    } as any)
    showToast({ title: next === 'published' ? 'Published' : 'Saved', message: `${label.value} ${next === 'published' ? 'is live' : 'saved as draft'}.`, toastType: 'success' })
    router.push('/dashboard/studio')
  } catch (error: any) {
    showToast({ title: 'Could not save', message: error?.response?.data?.message || 'Try again.', toastType: 'error' })
  } finally { saving.value = false }
}
onBeforeUnmount(() => {
  stream?.getTracks().forEach(t => t.stop())
  if (timer) clearInterval(timer)
})
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <NuxtLink to="/dashboard/studio" class="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100"><Icon name="lucide:arrow-left" class="h-4 w-4" /></NuxtLink>
        <div><p class="text-[9px] font-bold uppercase tracking-[0.14em] text-[#27628C]">{{ label }}</p><p class="text-[10px] text-slate-400">● {{ status === 'published' ? 'Ready to publish' : 'Draft' }}</p></div>
      </div>
      <div class="flex items-center gap-2">
        <button class="btn btn-outline" :disabled="!mediaUrl" @click="previewOpen = true"><Icon name="lucide:play" class="h-3.5 w-3.5" />Preview</button>
        <button class="btn btn-primary" :disabled="saving" @click="save('published')">{{ saving ? 'Publishing…' : 'Continue' }}</button>
      </div>
    </div>

    <div class="rounded-2xl border border-slate-200 bg-white p-5">
      <div v-if="mediaUrl" class="grid gap-4 md:grid-cols-[1.1fr_.9fr]">
        <div class="flex min-h-[280px] items-center justify-center rounded-xl bg-[#f7f9f8] p-4">
          <video v-if="!isAudio" :src="mediaUrl" controls class="max-h-[300px] w-full rounded-lg" />
          <audio v-else :src="mediaUrl" controls class="w-full" />
        </div>
        <div class="flex flex-col justify-center">
          <p class="text-[10px] font-bold uppercase tracking-[0.12em] text-[#27628C]">Media attached</p>
          <p class="mt-2 text-sm font-semibold text-slate-800">{{ title || `${label} ready to publish` }}</p>
          <p class="mt-1 text-[10px] text-slate-400">{{ isAudio ? 'Audio file' : 'Video file' }} · attached</p>
          <div class="mt-4 flex flex-wrap gap-2"><button class="btn btn-outline" @click="fileInput?.click()">Replace file</button><button class="btn btn-ghost" @click="mediaUrl = ''">Remove</button></div>
        </div>
      </div>
      <div v-else-if="recording" class="flex min-h-[280px] flex-col items-center justify-center rounded-xl border border-dashed border-rose-200 bg-rose-50/30 text-center">
        <span class="flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/10 text-rose-500"><Icon :name="recorderMode === 'video' ? 'lucide:video' : 'lucide:mic'" class="h-5 w-5" /></span>
        <p class="mt-3 text-sm font-semibold text-slate-800">Recording {{ recorderMode }}</p>
        <p class="mt-1 text-[10px] text-slate-400">{{ Math.floor(recordingSeconds / 60) }}:{{ String(recordingSeconds % 60).padStart(2, '0') }}</p>
        <button class="btn btn-danger mt-4" @click="stopRecording">Stop recording</button>
      </div>
      <div v-else class="grid gap-4 md:grid-cols-[1.15fr_.85fr]">
        <button class="flex min-h-[280px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-center transition hover:border-[#27628C]/50 hover:bg-[#fbfdfe]" @click="fileInput?.click()">
          <span class="flex h-10 w-10 items-center justify-center rounded-full bg-slate-50 text-slate-400"><Icon :name="uploading ? 'lucide:loader-2' : 'lucide:upload'" class="h-5 w-5" :class="{ 'animate-spin': uploading }" /></span>
          <p class="mt-3 text-[12px] font-semibold text-slate-700">{{ uploading ? 'Uploading…' : 'Upload a video or audio file' }}</p>
          <p class="mt-1 text-[9.5px] text-slate-400">Audio or video · up to 100MB</p>
        </button>
        <div class="flex flex-col justify-center rounded-xl bg-[#f7f9f8] p-4">
          <p class="text-[10px] text-slate-500">Or record it here</p>
          <button class="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left text-[10.5px] font-semibold text-slate-700 hover:border-[#27628C]/30" @click="startRecording('video')"><Icon name="lucide:video" class="h-4 w-4 text-[#27628C]" />Record video</button>
          <button class="mt-2 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left text-[10.5px] font-semibold text-slate-700 hover:border-[#27628C]/30" @click="startRecording('audio')"><Icon name="lucide:mic" class="h-4 w-4 text-[#27628C]" />Record audio</button>
        </div>
      </div>
      <input ref="fileInput" type="file" accept="audio/*,video/*" class="hidden" @change="upload" />
    </div>

    <div class="grid gap-5 lg:grid-cols-[1.4fr_.6fr]">
      <div class="rounded-2xl border border-slate-200 bg-white p-5">
        <textarea v-model="title" rows="1" placeholder="Title" class="w-full resize-none border-0 bg-transparent text-[1.8rem] font-bold tracking-[-0.03em] text-slate-900 outline-none placeholder:text-slate-300" />
        <input v-model="subtitle" class="mt-2 w-full border-0 bg-transparent text-[13px] text-slate-500 outline-none placeholder:text-slate-300" placeholder="Add a subtitle…" />
        <div class="mt-4 flex items-center gap-2"><span class="flex h-7 w-7 items-center justify-center rounded-full bg-[#27628C] text-[9px] font-bold text-white">{{ author.charAt(0) }}</span><span class="text-[10px] font-semibold text-slate-600">{{ author }}</span><span class="text-slate-300">·</span><span class="text-[10px] text-slate-400">{{ label }}</span></div>
        <div class="mt-5 border-t border-slate-100 pt-4"><RichTextEditor v-model="body" placeholder="Add show notes…" /></div>
      </div>
      <aside class="space-y-4">
        <section class="rounded-2xl border border-slate-200 bg-white p-4">
          <p class="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">Episode settings</p>
          <div class="mt-3"><label class="field-label">Cover image</label><button class="input flex items-center justify-between text-left text-slate-500" @click="coverInput?.click()"><span>{{ coverImage ? 'Replace cover' : 'Upload cover' }}</span><Icon name="lucide:image-plus" class="h-4 w-4" /></button><input ref="coverInput" type="file" accept="image/*" class="hidden" @change="uploadCover" /></div>
          <div v-if="coverImage" class="mt-2 overflow-hidden rounded-lg border border-slate-200"><img :src="coverImage" alt="" class="h-32 w-full object-cover" /></div>
          <div class="mt-3"><label class="field-label">Tags</label><input v-model="tags" class="input" placeholder="Comma-separated" /></div>
          <div class="mt-3"><label class="field-label">Status</label><SelectInput v-model="status" :options="[{ label: 'Draft', value: 'draft' }, { label: 'Published', value: 'published' }]" /></div>
          <button class="btn btn-outline mt-4 w-full" :disabled="saving || !title.trim()" @click="save('draft')">Save draft</button>
        </section>
        <p class="px-1 text-[9px] leading-4 text-slate-400">Uploads and recordings are stored in Cloudinary. Keep media under 100MB.</p>
      </aside>
    </div>

    <div v-if="previewOpen" class="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4" @click.self="previewOpen = false">
      <div class="w-full max-w-3xl rounded-2xl bg-white p-4 shadow-2xl">
        <div class="flex items-center justify-between"><div><p class="text-[9px] font-bold uppercase tracking-[0.12em] text-[#27628C]">{{ label }}</p><h3 class="mt-1 text-lg font-bold text-slate-900">{{ title }}</h3></div><button class="text-slate-400" @click="previewOpen = false"><Icon name="lucide:x" class="h-4 w-4" /></button></div>
        <video v-if="!isAudio" :src="mediaUrl" controls class="mt-4 max-h-[60vh] w-full rounded-lg bg-black" />
        <audio v-else :src="mediaUrl" controls class="mt-4 w-full" />
        <p v-if="subtitle" class="mt-3 text-sm text-slate-500">{{ subtitle }}</p>
      </div>
    </div>
  </div>
</template>
