<script setup lang="ts">
import { ref, onBeforeUnmount } from 'vue'
import { useCustomToast } from '@/composables/core/useCustomToast'
import { useSingleUploadFile } from '@/composables/core/useSingleUpload'
import { studio_api } from '@/api_factory/modules/studio'

definePageMeta({ layout: 'dashboard', middleware: 'auth', permission: 'studio:create' })
const { showToast } = useCustomToast()
const { singleUploadFile, loading: uploading } = useSingleUploadFile()

const mode = ref<'audio' | 'video'>('audio')
const title = ref('')
const recording = ref(false)
const seconds = ref(0)
const blob = ref<Blob | null>(null)
const previewUrl = ref('')
const saving = ref(false)
let stream: MediaStream | null = null
let recorder: MediaRecorder | null = null
let chunks: BlobPart[] = []
let timer: ReturnType<typeof setInterval> | null = null

const start = async () => {
  if (!navigator.mediaDevices?.getUserMedia) {
    showToast({ title: 'Not supported', message: 'This browser cannot record audio or video.', toastType: 'error' })
    return
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: mode.value === 'video' })
    chunks = []
    recorder = new MediaRecorder(stream)
    recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data) }
    recorder.onstop = () => {
      blob.value = new Blob(chunks, { type: mode.value === 'video' ? 'video/webm' : 'audio/webm' })
      previewUrl.value = URL.createObjectURL(blob.value)
      stream?.getTracks().forEach(track => track.stop())
      stream = null
    }
    recorder.start()
    recording.value = true
    seconds.value = 0
    timer = setInterval(() => { seconds.value += 1 }, 1000)
  } catch {
    showToast({ title: 'Permission denied', message: 'Allow microphone and camera access to record.', toastType: 'error' })
  }
}

const stop = () => {
  recorder?.stop()
  recording.value = false
  if (timer) clearInterval(timer)
  timer = null
}

const reset = () => {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  blob.value = null
  previewUrl.value = ''
  seconds.value = 0
  title.value = ''
}

const save = async () => {
  if (!blob.value) return
  if (!title.value.trim()) {
    showToast({ title: 'Title required', message: 'Name this recording before saving.', toastType: 'error' })
    return
  }
  if (blob.value.size > 10 * 1024 * 1024) {
    showToast({ title: 'Recording too large', message: 'Keep it under 10MB or download it instead.', toastType: 'error' })
    return
  }
  saving.value = true
  try {
    const extension = mode.value === 'video' ? 'webm' : 'webm'
    const file = new File([blob.value], `${title.value.trim().replace(/\s+/g, '-').toLowerCase()}.${extension}`, { type: blob.value.type })
    const uploaded = await singleUploadFile(file)
    if (!uploaded?.url) throw new Error('Upload failed')
    await studio_api.$_create_item({
      type: 'recording',
      title: title.value.trim(),
      mediaUrl: uploaded.url,
      status: 'published',
      duration: Math.max(1, Math.ceil(seconds.value / 60)),
    })
    showToast({ title: 'Published', message: 'Recording saved to Studio.', toastType: 'success' })
    reset()
  } catch (error: any) {
    showToast({ title: 'Could not save', message: error?.response?.data?.message || 'Upload failed. You can download the file instead.', toastType: 'error' })
  } finally {
    saving.value = false
  }
}

onBeforeUnmount(() => {
  stream?.getTracks().forEach(track => track.stop())
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  if (timer) clearInterval(timer)
})
</script>

<template>
  <div class="w-full space-y-5">
    <div class="flex items-center justify-between gap-3">
      <div>
        <NuxtLink to="/dashboard/studio" class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#27628C]">Studio</NuxtLink>
        <h1 class="mt-1 text-2xl font-bold tracking-[-0.04em] text-slate-900">Recording studio</h1>
        <p class="mt-1 text-xs text-slate-500">Record audio or video in the browser, then publish it to Studio.</p>
      </div>
      <NuxtLink to="/dashboard/studio" class="btn btn-outline">Back</NuxtLink>
    </div>

    <div class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
    <section class="rounded-2xl border border-slate-200 bg-white p-5">
      <div class="flex flex-wrap items-center gap-2">
        <button class="btn" :class="mode === 'audio' ? 'btn-primary' : 'btn-outline'" :disabled="recording" @click="mode = 'audio'">Audio</button>
        <button class="btn" :class="mode === 'video' ? 'btn-primary' : 'btn-outline'" :disabled="recording" @click="mode = 'video'">Video</button>
        <span v-if="recording" class="ml-auto inline-flex items-center gap-2 text-[11px] font-semibold text-rose-600"><span class="h-2 w-2 animate-pulse rounded-full bg-rose-500" /> Recording {{ Math.floor(seconds / 60) }}:{{ String(seconds % 60).padStart(2, '0') }}</span>
      </div>

      <div class="mt-5 flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-[#fbfcfc] px-4 py-12 text-center">
        <div class="flex h-14 w-14 items-center justify-center rounded-full bg-[#27628C]/10 text-[#27628C]">
          <Icon :name="mode === 'video' ? 'lucide:video' : 'lucide:mic'" class="h-6 w-6" />
        </div>
        <p class="mt-4 text-sm font-semibold text-slate-800">{{ recording ? 'Recording in progress…' : blob ? 'Recording ready' : 'Ready when you are.' }}</p>
        <p class="mt-1 text-[11px] text-slate-400">{{ recording ? 'Speak clearly. You can stop whenever you are done.' : 'Your recording stays in the browser until you save it.' }}</p>
        <div class="mt-5 flex flex-wrap justify-center gap-2">
          <button v-if="!recording && !blob" class="btn btn-primary" @click="start">Start recording</button>
          <button v-if="recording" class="btn btn-danger" @click="stop">Stop recording</button>
          <button v-if="blob && !recording" class="btn btn-outline" @click="reset">Record again</button>
        </div>
      </div>

      <div v-if="previewUrl" class="mt-4">
        <video v-if="mode === 'video'" :src="previewUrl" controls class="w-full rounded-xl border border-slate-200" />
        <audio v-else :src="previewUrl" controls class="w-full" />
      </div>

      <div v-if="blob" class="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
        <input v-model="title" class="input" placeholder="Recording title" />
        <button class="btn btn-primary" :disabled="saving || uploading" @click="save">{{ saving || uploading ? 'Saving…' : 'Publish recording' }}</button>
      </div>
      <p v-if="blob" class="mt-2 text-[9.5px] text-slate-400">Recordings over 10MB cannot be uploaded. You can download and add them as a media URL instead.</p>
    </section>

    <aside class="space-y-4">
      <section class="rounded-2xl border border-slate-200 bg-white p-5">
        <p class="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">Recording tips</p>
        <ul class="mt-3 space-y-3 text-[10.5px] leading-5 text-slate-500">
          <li class="flex gap-2"><Icon name="lucide:check" class="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#27628C]" />Use a quiet room and test your microphone first.</li>
          <li class="flex gap-2"><Icon name="lucide:check" class="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#27628C]" />For video, sit facing a light source rather than a bright window behind you.</li>
          <li class="flex gap-2"><Icon name="lucide:check" class="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#27628C]" />Keep recordings short enough to stay under the 10MB upload limit.</li>
        </ul>
      </section>
      <section class="rounded-2xl border border-[#dbe7ee] bg-[#f5f9fb] p-5">
        <p class="text-[9px] font-bold uppercase tracking-[0.12em] text-[#27628C]">What happens next</p>
        <p class="mt-2 text-[11px] leading-6 text-slate-600">Published recordings appear in Studio → Recordings and on the public Studio page. You can edit the title or remove it later.</p>
        <NuxtLink to="/dashboard/studio" class="btn btn-outline mt-4 w-full">View Studio</NuxtLink>
      </section>
    </aside>
    </div>
  </div>
</template>
