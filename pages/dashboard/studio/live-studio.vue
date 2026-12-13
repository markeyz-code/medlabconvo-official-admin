<script setup lang="ts">
import { ref, reactive, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { io, type Socket } from 'socket.io-client'
import { useCustomToast } from '@/composables/core/useCustomToast'
import { useSingleUploadFile } from '@/composables/core/useSingleUpload'
import { liveStudio_api } from '@/api_factory/modules/liveStudio'
import { studio_api } from '@/api_factory/modules/studio'
import { useUser } from '@/composables/modules/auth/user'

definePageMeta({ layout: 'dashboard', middleware: 'auth', permission: 'studio:create' })
const { showToast } = useCustomToast()
const { singleUploadFile, loading: uploading } = useSingleUploadFile()
const apiBase = (import.meta.env.VITE_BASE_URL as string) || ''
const { user } = useUser()
const router = useRouter()
const publicBase = 'https://www.medlabconvo.com'

const title = ref('Live with MedLabConvo')
const hostName = ref('MedLabConvo')
const setupVideo = ref<HTMLVideoElement | null>(null)
const devices = ref<MediaDeviceInfo[]>([])
const camId = ref('')
const micId = ref('')
const audience = ref('everyone')
const sendEmailWhenLive = ref(false)
const scheduleLater = ref(false)
const scheduledAt = ref('')
const preparing = ref(false)
const room = ref<any>(null)
const socket = ref<Socket | null>(null)
const localStream = ref<MediaStream | null>(null)
const localVideo = ref<HTMLVideoElement | null>(null)
const peers = ref<any[]>([])
const joined = ref(false)
const connecting = ref(false)
const audioOn = ref(true)
const videoOn = ref(true)
const screenOn = ref(false)
const recording = ref(false)
const recordSeconds = ref(0)
const publishing = ref(false)
const inviteCopied = ref(false)
const activePanel = ref<'people' | 'settings'>('people')
const settingsError = ref('')

let pcs = new Map<string, RTCPeerConnection>()
let recorder: MediaRecorder | null = null
let recordChunks: BlobPart[] = []
let recordTimer: ReturnType<typeof setInterval> | null = null
let recordCanvas: HTMLCanvasElement | null = null
let animationFrame = 0
let audioContext: AudioContext | null = null
let displayStream: MediaStream | null = null

const inviteUrl = computed(() => room.value ? `${publicBase}/studio/live/${room.value.roomId}` : '')
const participantCount = computed(() => peers.value.length + 1)

const attachLocal = () => nextTick(() => {
  if (localVideo.value && localStream.value) localVideo.value.srcObject = localStream.value
})

const attachSetup = () => nextTick(() => { if (setupVideo.value && localStream.value) setupVideo.value.srcObject = localStream.value })

const preparePreview = async () => {
  preparing.value = true
  try {
    localStream.value = await navigator.mediaDevices.getUserMedia({ audio: true, video: true })
    attachSetup()
    devices.value = await navigator.mediaDevices.enumerateDevices()
    camId.value = localStream.value.getVideoTracks()[0]?.getSettings().deviceId || ''
    micId.value = localStream.value.getAudioTracks()[0]?.getSettings().deviceId || ''
  } catch {
    settingsError.value = 'Camera or microphone access was not granted. You can still enter with your current permission settings.'
  } finally { preparing.value = false }
}

const switchCamera = async () => {
  if (!localStream.value) return
  try {
    const next = await navigator.mediaDevices.getUserMedia({ video: camId.value ? { deviceId: { exact: camId.value } } : true, audio: false })
    const track = next.getVideoTracks()[0]
    const old = localStream.value.getVideoTracks()[0]
    if (old) { localStream.value.removeTrack(old); old.stop() }
    localStream.value.addTrack(track)
    attachSetup(); attachLocal()
  } catch { showToast({ title: 'Camera unavailable', message: 'That camera could not be started.', toastType: 'error' }) }
  pcs.forEach(pc => {
    const sender = pc.getSenders().find(s => s.track?.kind === 'video')
    sender?.replaceTrack(track)
  })
  attachSetup(); attachLocal()
}

const switchMic = async () => {
  if (!localStream.value) return
  try {
    const next = await navigator.mediaDevices.getUserMedia({ audio: micId.value ? { deviceId: { exact: micId.value } } : true, video: false })
    const track = next.getAudioTracks()[0]
    const old = localStream.value.getAudioTracks()[0]
    if (old) { localStream.value.removeTrack(old); old.stop() }
    localStream.value.addTrack(track)
    attachSetup()
  } catch { showToast({ title: 'Microphone unavailable', message: 'That microphone could not be started.', toastType: 'error' }) }
  pcs.forEach(pc => {
    const sender = pc.getSenders().find(s => s.track?.kind === 'audio')
    sender?.replaceTrack(track)
  })
  attachSetup()
}

onMounted(() => {
  preparePreview()
  const name = `${user.value?.firstName || ''} ${user.value?.lastName || ''}`.trim()
  if (name) { hostName.value = name; title.value = `Live with ${name}` }
})

const getMedia = async () => {
  localStream.value = await navigator.mediaDevices.getUserMedia({ audio: true, video: true })
  attachLocal()
}

const createRoom = async () => {
  if (!title.value.trim()) return
  connecting.value = true
  try {
    if (!localStream.value) await getMedia()
    if (scheduleLater.value) {
      if (!scheduledAt.value) throw new Error('Choose a date and time to schedule this session.')
      await studio_api.$_create_item({ type: 'live', title: title.value.trim(), body: 'A scheduled MedLabConvo live session.', status: 'scheduled', scheduledAt: scheduledAt.value, participants: [hostName.value] })
      showToast({ title: 'Session scheduled', message: 'It is now in Studio → Live video.', toastType: 'success' })
      router.push('/dashboard/studio')
      return
    }
    const res = await liveStudio_api.$_create_room({ title: title.value.trim(), hostName: hostName.value.trim() || 'Host' })
    room.value = res.data
    attachLocal()
    connectSocket()
    if (sendEmailWhenLive.value) {
      liveStudio_api.$_notify_subscribers(res.data.roomId).then(() => {
        showToast({ title: 'Subscribers notified', message: 'The live link is being emailed to active subscribers.', toastType: 'success' })
      }).catch(() => {})
    }
  } catch (error: any) {
    showToast({ title: 'Could not open studio', message: error?.response?.data?.message || 'Check camera and microphone access.', toastType: 'error' })
  } finally { connecting.value = false }
}

const connectSocket = () => {
  socket.value = io(apiBase, { transports: ['websocket'], reconnection: true })
  socket.value.on('connect', () => {
    socket.value?.emit('live:join', { roomId: room.value.roomId, name: hostName.value || 'Host', role: 'host' })
  })
  socket.value.on('live:joined', (payload: any) => {
    joined.value = true
    peers.value = (payload.peers || []).map((p: any) => ({ ...p, stream: null }))
    for (const peer of payload.peers || []) makePeer(peer.socketId, true)
  })
  socket.value.on('live:peer-joined', (peer: any) => {
    if (!peers.value.find(p => p.socketId === peer.socketId)) peers.value.push({ ...peer, stream: null })
  })
  socket.value.on('live:peer-left', ({ socketId }: any) => {
    peers.value = peers.value.filter(p => p.socketId !== socketId)
    pcs.get(socketId)?.close()
    pcs.delete(socketId)
  })
  socket.value.on('live:peer-state', (peer: any) => {
    const found = peers.value.find(p => p.socketId === peer.socketId)
    if (found) Object.assign(found, peer)
  })
  socket.value.on('live:signal', async ({ from, signal }: any) => {
    let pc = pcs.get(from)
    if (!pc) pc = makePeer(from, false) as RTCPeerConnection
    if (!pc) return
    if (signal.sdp) {
      await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp))
      if (signal.sdp.type === 'offer') {
        const answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)
        socket.value?.emit('live:signal', { to: from, signal: { sdp: pc.localDescription } })
      }
    } else if (signal.candidate) {
      await pc.addIceCandidate(new RTCIceCandidate(signal.candidate)).catch(() => {})
    }
  })
  socket.value.on('live:error', ({ message }: any) => {
    showToast({ title: 'Studio error', message, toastType: 'error' })
  })
}

const makePeer = (socketId: string, initiator: boolean) => {
  if (!localStream.value) return null
  const existing = pcs.get(socketId)
  if (existing) return existing
  const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] })
  pcs.set(socketId, pc)
  localStream.value.getTracks().forEach(track => pc.addTrack(track, localStream.value!))
  pc.onicecandidate = (event) => {
    if (event.candidate) socket.value?.emit('live:signal', { to: socketId, signal: { candidate: event.candidate } })
  }
  pc.ontrack = (event) => {
    const peer = peers.value.find(p => p.socketId === socketId)
    if (peer) peer.stream = event.streams[0]
  }
  pc.onconnectionstatechange = () => {
    if (['failed', 'closed'].includes(pc.connectionState)) {
      peers.value = peers.value.filter(p => p.socketId !== socketId)
      pcs.delete(socketId)
    }
  }
  if (initiator) {
    pc.createOffer().then(async (offer) => {
      await pc.setLocalDescription(offer)
      socket.value?.emit('live:signal', { to: socketId, signal: { sdp: pc.localDescription } })
    })
  }
  return pc
}

const toggleAudio = () => {
  if (!localStream.value) return
  audioOn.value = !audioOn.value
  localStream.value.getAudioTracks().forEach(track => track.enabled = audioOn.value)
  socket.value?.emit('live:media-state', { audio: audioOn.value })
}
const toggleVideo = () => {
  if (!localStream.value) return
  videoOn.value = !videoOn.value
  localStream.value.getVideoTracks().forEach(track => track.enabled = videoOn.value)
  socket.value?.emit('live:media-state', { video: videoOn.value })
}

const shareScreen = async () => {
  if (!localStream.value) return
  if (screenOn.value) return stopScreen()
  try {
    const screen = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
    displayStream = screen
    const screenTrack = screen.getVideoTracks()[0]
    for (const pc of pcs.values()) {
      const sender = pc.getSenders().find(s => s.track?.kind === 'video')
      await sender?.replaceTrack(screenTrack)
    }
    screenTrack.onended = stopScreen
    screenOn.value = true
    socket.value?.emit('live:media-state', { screen: true })
  } catch {}
}
const stopScreen = async () => {
  displayStream?.getTracks().forEach(t => t.stop())
  displayStream = null
  screenOn.value = false
  const cameraTrack = localStream.value?.getVideoTracks()[0]
  if (cameraTrack) {
    for (const pc of pcs.values()) {
      const sender = pc.getSenders().find(s => s.track?.kind === 'video')
      await sender?.replaceTrack(cameraTrack)
    }
  }
  socket.value?.emit('live:media-state', { screen: false })
}

const copyInvite = async () => {
  try {
    await navigator.clipboard.writeText(inviteUrl.value)
    inviteCopied.value = true
    setTimeout(() => { inviteCopied.value = false }, 2000)
  } catch {}
}

const drawFrame = () => {
  if (!recordCanvas) return
  const ctx = recordCanvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#0b1720'
  ctx.fillRect(0, 0, recordCanvas.width, recordCanvas.height)
  const videos = [...document.querySelectorAll<HTMLVideoElement>('video[data-live]')]
  const cols = videos.length > 1 ? 2 : 1
  const rows = Math.ceil(videos.length / cols)
  const gap = 12
  const cellW = (recordCanvas.width - gap * (cols + 1)) / cols
  const cellH = (recordCanvas.height - gap * (rows + 1)) / rows
  videos.forEach((video, index) => {
    const col = index % cols
    const row = Math.floor(index / cols)
    const x = gap + col * (cellW + gap)
    const y = gap + row * (cellH + gap)
    if (video.videoWidth && video.videoHeight) {
      const scale = Math.min(cellW / video.videoWidth, cellH / video.videoHeight)
      const w = video.videoWidth * scale
      const h = video.videoHeight * scale
      ctx.drawImage(video, x + (cellW - w) / 2, y + (cellH - h) / 2, w, h)
    }
  })
  if (recording.value) animationFrame = requestAnimationFrame(drawFrame)
}

const startRecording = async () => {
  if (!localStream.value || recording.value) return
  try {
    recordCanvas = document.createElement('canvas')
    recordCanvas.width = 1280
    recordCanvas.height = 720
    const canvasStream = recordCanvas.captureStream(30)
    audioContext = new AudioContext()
    const destination = audioContext.createMediaStreamDestination()
    const connectAudio = (stream: MediaStream) => {
      if (!stream.getAudioTracks().length) return
      const source = audioContext!.createMediaStreamSource(stream)
      source.connect(destination)
    }
    connectAudio(localStream.value)
    peers.value.forEach(peer => { if (peer.stream) connectAudio(peer.stream) })
    const output = new MediaStream([...canvasStream.getVideoTracks(), ...destination.stream.getAudioTracks()])
    recordChunks = []
    recorder = new MediaRecorder(output, { mimeType: 'video/webm' })
    recorder.ondataavailable = (event) => { if (event.data.size) recordChunks.push(event.data) }
    recorder.onstop = async () => {
      const blob = new Blob(recordChunks, { type: 'video/webm' })
      await publishRecording(blob)
    }
    recorder.start(1000)
    recording.value = true
    recordSeconds.value = 0
    recordTimer = setInterval(() => { recordSeconds.value += 1 }, 1000)
    drawFrame()
  } catch (error: any) {
    showToast({ title: 'Recording failed', message: 'This browser could not start the recording.', toastType: 'error' })
  }
}

const stopRecording = () => {
  recorder?.stop()
  recording.value = false
  if (recordTimer) clearInterval(recordTimer)
  recordTimer = null
  cancelAnimationFrame(animationFrame)
  audioContext?.close()
  audioContext = null
}

const publishRecording = async (blob: Blob) => {
  if (blob.size > 10 * 1024 * 1024) {
    showToast({ title: 'Recording too large', message: 'The recording is over 10MB. Keep studio recordings shorter or download the file.', toastType: 'error' })
    return
  }
  publishing.value = true
  try {
    const file = new File([blob], `studio-${Date.now()}.webm`, { type: 'video/webm' })
    const uploaded = await singleUploadFile(file)
    if (!uploaded?.url) throw new Error('Upload failed')
    await studio_api.$_create_item({
      type: 'recording', title: `${title.value} — live recording`, body: 'Recorded in the MedLabConvo live studio.', mediaUrl: uploaded.url, status: 'published', duration: Math.max(1, Math.ceil(recordSeconds.value / 60)),
    })
    showToast({ title: 'Recording published', message: 'The studio recording is now in Studio.', toastType: 'success' })
  } catch (error: any) {
    showToast({ title: 'Could not publish', message: error?.message || 'Upload failed.', toastType: 'error' })
  } finally { publishing.value = false }
}

const leaveStudio = () => {
  socket.value?.emit('live:leave')
  socket.value?.disconnect()
  localStream.value?.getTracks().forEach(t => t.stop())
  displayStream?.getTracks().forEach(t => t.stop())
  pcs.forEach(pc => pc.close())
  pcs.clear()
  peers.value = []
  room.value = null
  joined.value = false
}

onBeforeUnmount(() => leaveStudio())
</script>

<template>
  <div class="fixed inset-0 z-[100] overflow-y-auto bg-[#0b0d10] text-white">
    <template v-if="!room">
      <div class="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#08090b] px-3 py-6">
        <div class="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(39,98,140,0.25),transparent_55%)]" />
        <button class="absolute left-4 top-4 z-20 text-white/40 hover:text-white" title="Back to Studio" @click="router.push('/dashboard/studio')"><Icon name="lucide:x" class="h-5 w-5" /></button>
        <div class="relative z-10 w-full max-w-[820px] rounded-2xl border border-white/10 bg-[#1b1c20] p-4 shadow-2xl">
          <div class="flex items-center justify-between"><p class="text-[11px] font-semibold text-white/80">Setup your livestream room</p><span class="rounded bg-white/5 px-2 py-1 text-[8px] font-semibold text-white/35">● Preview mode</span></div>
          <div class="mt-4 grid gap-4 md:grid-cols-[1.15fr_.85fr]">
            <div>
              <div class="relative aspect-video overflow-hidden rounded-lg bg-black">
                <video ref="setupVideo" autoplay muted playsinline class="h-full w-full object-cover" />
                <div v-if="!localStream" class="absolute inset-0 flex items-center justify-center"><div class="text-center"><Icon name="lucide:video-off" class="mx-auto h-6 w-6 text-white/25" /><p class="mt-2 text-[10px] text-white/35">{{ preparing ? 'Preparing camera…' : 'Camera preview unavailable' }}</p></div></div>
                <span class="absolute bottom-2 left-2 flex items-center gap-1 rounded bg-black/60 px-2 py-1 text-[8px] text-white/65"><Icon name="lucide:mic" class="h-3 w-3" /> Preview</span>
              </div>
              <div class="mt-2 grid grid-cols-2 gap-2">
                <label class="flex h-9 items-center gap-2 rounded border border-white/10 bg-white/[0.04] px-2 text-[9px] text-white/50"><Icon name="lucide:video" class="h-3.5 w-3.5 shrink-0" /><select v-model="camId" class="min-w-0 flex-1 bg-transparent text-[9px] text-white/65 outline-none" @change="switchCamera"><option value="" class="bg-[#1b1c20]">Default camera</option><option v-for="d in devices.filter(d => d.kind === 'videoinput')" :key="d.deviceId" :value="d.deviceId" class="bg-[#1b1c20]">{{ d.label || 'Camera' }}</option></select></label>
                <label class="flex h-9 items-center gap-2 rounded border border-white/10 bg-white/[0.04] px-2 text-[9px] text-white/50"><Icon name="lucide:mic" class="h-3.5 w-3.5 shrink-0" /><select v-model="micId" class="min-w-0 flex-1 bg-transparent text-[9px] text-white/65 outline-none" @change="switchMic"><option value="" class="bg-[#1b1c20]">Default microphone</option><option v-for="d in devices.filter(d => d.kind === 'audioinput')" :key="d.deviceId" :value="d.deviceId" class="bg-[#1b1c20]">{{ d.label || 'Microphone' }}</option></select></label>
              </div>
            </div>
            <div class="flex flex-col">
              <label class="text-[9px] font-semibold text-white/45">Title <span class="float-right text-white/20">Required</span></label>
              <input v-model="title" class="mt-1 h-9 w-full rounded border border-white/10 bg-transparent px-2.5 text-[11px] text-white outline-none focus:border-[#DE6129]/70" />
              <label class="mt-3 text-[9px] font-semibold text-white/45">Audience</label>
              <select v-model="audience" class="mt-1 h-9 w-full rounded border border-white/10 bg-transparent px-2.5 text-[11px] text-white/70 outline-none"><option value="everyone" class="bg-[#1b1c20]">Everyone</option><option value="subscribers" disabled class="bg-[#1b1c20]">Subscribers only (member access not enabled)</option></select>
              <button type="button" class="mt-3 flex items-center justify-between rounded border border-white/10 px-2.5 py-2 text-left" @click="sendEmailWhenLive = !sendEmailWhenLive"><span class="text-[9.5px] text-white/55">Send email when live video starts</span><span class="flex h-4 w-7 items-center rounded-full p-0.5" :class="sendEmailWhenLive ? 'bg-[#DE6129]' : 'bg-white/15'"><span class="h-3 w-3 rounded-full bg-white transition-transform" :class="sendEmailWhenLive ? 'translate-x-3' : ''" /></span></button>
              <button type="button" class="mt-2 flex items-center justify-between rounded border border-white/10 px-2.5 py-2 text-left" @click="scheduleLater = !scheduleLater"><span class="text-[9.5px] text-white/55">Schedule for later</span><span class="flex h-4 w-7 items-center rounded-full p-0.5" :class="scheduleLater ? 'bg-[#DE6129]' : 'bg-white/15'"><span class="h-3 w-3 rounded-full bg-white transition-transform" :class="scheduleLater ? 'translate-x-3' : ''" /></span></button>
              <input v-if="scheduleLater" v-model="scheduledAt" type="datetime-local" class="mt-2 h-9 w-full rounded border border-white/10 bg-transparent px-2 text-[10px] text-white/70 outline-none" />
              <div class="mt-auto pt-4">
                <button class="flex h-9 w-full items-center justify-center rounded bg-[#DE6129] text-[11px] font-bold text-white transition hover:bg-[#c95420] disabled:opacity-40" :disabled="connecting || !title.trim()" @click="createRoom">{{ connecting ? 'Opening…' : scheduleLater ? 'Schedule session' : 'Continue' }}</button>
                <p class="mt-2 text-center text-[8.5px] text-white/25">Guests join from the invite link after setup</p>
                <p v-if="settingsError" class="mt-2 text-center text-[8.5px] text-amber-300/70">{{ settingsError }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
    <template v-else>
      <div class="flex min-h-[calc(100vh-72px)] flex-col">
        <div class="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div class="flex items-center gap-3">
            <button class="text-white/50 hover:text-white" @click="leaveStudio(); router.push('/dashboard/studio')"><Icon name="lucide:x" class="h-5 w-5" /></button>
            <span class="rounded bg-white/10 px-2 py-1 text-[9px] font-semibold text-white/60">● Preview mode</span>
            <span class="text-[11px] text-white/35">{{ room.title }}</span>
          </div>
          <div class="flex items-center gap-2">
            <span class="text-[9.5px] text-white/35">{{ joined ? `${participantCount} in room` : 'Connecting…' }}</span>
          </div>
        </div>

        <div class="flex flex-1 min-h-0 flex-col xl:flex-row">
          <div class="flex min-h-0 flex-1 flex-col p-3">
            <div class="grid flex-1 grid-cols-1 gap-2 md:grid-cols-2">
              <div class="relative flex min-h-[220px] items-center justify-center overflow-hidden rounded-xl bg-black/50">
                <video data-live ref="localVideo" autoplay muted playsinline class="h-full w-full object-cover" />
                <span class="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 text-[9px] text-white/80">{{ hostName }} (you)</span>
              </div>
              <div v-for="peer in peers" :key="peer.socketId" class="relative flex min-h-[220px] items-center justify-center overflow-hidden rounded-xl bg-black/50">
                <video data-live autoplay playsinline class="h-full w-full object-cover" :srcObject="peer.stream" />
                <span class="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 text-[9px] text-white/80">{{ peer.name }}</span>
                <span v-if="!peer.audio || !peer.video" class="absolute right-2 top-2 rounded bg-black/60 px-2 py-1 text-[8px] text-white/60">{{ !peer.video ? 'Camera off' : 'Muted' }}</span>
              </div>
              <div v-if="!peers.length" class="hidden items-center justify-center rounded-xl border border-dashed border-white/10 text-center md:flex">
                <div><p class="text-xs font-semibold text-white/40">Waiting for guests</p><p class="mt-1 text-[9px] text-white/25">Share the invite link to bring someone in.</p></div>
              </div>
            </div>

            <div class="mt-3 flex flex-wrap items-center justify-center gap-2 border-t border-white/10 pt-3">
              <button class="studio-control" :class="{ '!bg-white/20': audioOn }" @click="toggleAudio"><Icon :name="audioOn ? 'lucide:mic' : 'lucide:mic-off'" class="h-4 w-4" /> Audio</button>
              <button class="studio-control" :class="{ '!bg-white/20': videoOn }" @click="toggleVideo"><Icon :name="videoOn ? 'lucide:video' : 'lucide:video-off'" class="h-4 w-4" /> Camera</button>
              <button class="studio-control" :class="{ '!bg-white/20': screenOn }" @click="shareScreen"><Icon name="lucide:monitor-up" class="h-4 w-4" /> Share screen</button>
              <button class="studio-control" @click="activePanel = 'people'"><Icon name="lucide:user-plus" class="h-4 w-4" /> Invite guests</button>
              <button class="studio-control !bg-[#DE6129] text-white hover:!bg-[#c95420]" :disabled="publishing" @click="recording ? stopRecording() : startRecording()">
                <Icon :name="recording ? 'lucide:square' : publishing ? 'lucide:loader-2' : 'lucide:circle-dot'" class="h-4 w-4" :class="{ 'animate-spin': publishing }" />
                {{ recording ? `Stop recording · ${Math.floor(recordSeconds / 60)}:${String(recordSeconds % 60).padStart(2, '0')}` : publishing ? 'Publishing…' : 'Start recording' }}
              </button>
              <button class="studio-control !bg-white/10" @click="leaveStudio"><Icon name="lucide:phone-off" class="h-4 w-4" /> Leave</button>
            </div>
          </div>

          <aside class="w-full shrink-0 border-l border-white/10 bg-[#111417] xl:w-[300px]">
            <div class="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <p class="text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">{{ activePanel === 'people' ? 'Invite guests' : 'Studio settings' }}</p>
              <button class="text-white/35 hover:text-white" @click="activePanel = activePanel === 'people' ? 'settings' : 'people'"><Icon :name="activePanel === 'people' ? 'lucide:settings-2' : 'lucide:users'" class="h-4 w-4" /></button>
            </div>
            <div v-if="activePanel === 'people'" class="p-4">
              <p class="text-[10px] text-white/35">Share this link with guests. They can join without an account.</p>
              <div class="mt-3 flex gap-1.5">
                <input :value="inviteUrl" readonly class="h-9 min-w-0 flex-1 rounded-md border border-white/10 bg-white/[0.05] px-2.5 text-[9px] text-white/60 outline-none" />
                <button class="flex h-9 shrink-0 items-center rounded-md bg-[#DE6129] px-3 text-[9.5px] font-bold" @click="copyInvite">{{ inviteCopied ? 'Copied' : 'Copy' }}</button>
              </div>
              <div class="mt-5 border-t border-white/10 pt-4">
                <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-white/30">In the room · {{ participantCount }}</p>
                <div class="mt-3 space-y-2">
                  <div class="flex items-center gap-2"><span class="flex h-7 w-7 items-center justify-center rounded-full bg-[#27628C]/30 text-[9px] font-bold text-white">{{ hostName.charAt(0).toUpperCase() }}</span><span class="text-[10px] text-white/70">{{ hostName }} <span class="text-white/30">· host</span></span></div>
                  <div v-for="peer in peers" :key="peer.socketId" class="flex items-center gap-2"><span class="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[9px] font-bold text-white">{{ peer.name.charAt(0).toUpperCase() }}</span><span class="text-[10px] text-white/70">{{ peer.name }}</span></div>
                </div>
              </div>
            </div>
            <div v-else class="space-y-3 p-4">
              <p class="text-[10px] text-white/35">Your studio is currently in preview. Start recording when everyone is ready.</p>
              <div class="rounded-lg border border-white/10 p-3 text-[9.5px] leading-5 text-white/50">Recordings are published to Studio as video recordings. Keep them under 10MB for automatic publishing.</div>
            </div>
          </aside>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.studio-control {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 10px;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.08);
  color: rgba(255, 255, 255, 0.75);
  font-size: 10px;
  font-weight: 600;
  white-space: nowrap;
  transition: background 0.15s;
}
.studio-control:hover { background: rgba(255,255,255,0.16); color: #fff; }
</style>
