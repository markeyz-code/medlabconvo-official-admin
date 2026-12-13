<script setup lang="ts">
import { reactive, ref, computed, onMounted } from 'vue'
import { useCustomToast } from '@/composables/core/useCustomToast'
import { useSingleUploadFile } from '@/composables/core/useSingleUpload'
import SelectInput from '@/components/ui/SelectInput.vue'
import { studio_api, type StudioItem, type StudioType } from '@/api_factory/modules/studio'

const props = defineProps<{ item?: StudioItem | null; type: StudioType }>()
const emit = defineEmits(['saved', 'cancel'])
const router = useRouter()
const { showToast } = useCustomToast()
const { singleUploadFile, loading: uploadingCover } = useSingleUploadFile()

const form = reactive<StudioItem>({
  type: props.type,
  title: '',
  body: '',
  coverImage: '',
  mediaUrl: '',
  streamUrl: '',
  status: 'draft',
  scheduledAt: '',
  duration: undefined,
  participants: [],
  tags: [],
  authorName: 'MedLabConvo Editorial',
})

const saving = ref(false)
const participantsInput = ref('')
const tagsInput = ref('')
const coverInput = ref<HTMLInputElement | null>(null)

const statusOptions = computed(() => props.type === 'live' ? [
  { label: 'Draft', value: 'draft' },
  { label: 'Scheduled', value: 'scheduled' },
  { label: 'Live', value: 'live' },
  { label: 'Ended', value: 'ended' },
  { label: 'Published', value: 'published' },
] : [{ label: 'Draft', value: 'draft' }, { label: 'Published', value: 'published' }])

const labels: Record<StudioType, string> = {
  note: 'Note',
  chat: 'Chat thread',
  live: 'Live video',
  recording: 'Recording',
}

onMounted(() => {
  if (!props.item) return
  Object.assign(form, {
    ...props.item,
    scheduledAt: props.item.scheduledAt ? new Date(props.item.scheduledAt).toISOString().slice(0, 16) : '',
  })
  participantsInput.value = (props.item.participants || []).join(', ')
  tagsInput.value = (props.item.tags || []).join(', ')
})

const title = computed(() => props.item?._id ? `Edit ${labels[props.type]}` : `New ${labels[props.type]}`)

const uploadCover = async (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  const res = await singleUploadFile(file)
  if (res?.url) form.coverImage = res.url
  if (coverInput.value) coverInput.value.value = ''
}

const save = async () => {
  if (!form.title.trim()) {
    showToast({ title: 'Title required', message: 'Give this item a title.', toastType: 'error' })
    return
  }
  saving.value = true
  form.participants = participantsInput.value.split(',').map(v => v.trim()).filter(Boolean)
  form.tags = tagsInput.value.split(',').map(v => v.trim()).filter(Boolean)
  try {
    const res = props.item?._id
      ? await studio_api.$_update_item(props.item._id, form)
      : await studio_api.$_create_item(form)
    showToast({ title: 'Saved', message: `${labels[props.type]} saved.`, toastType: 'success' })
    emit('saved', res.data)
    router.push('/dashboard/studio')
  } catch (error: any) {
    showToast({ title: 'Could not save', message: error?.response?.data?.message || 'Try again.', toastType: 'error' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="w-full space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <NuxtLink to="/dashboard/studio" class="text-[10px] font-bold uppercase tracking-[0.14em] text-[#27628C]">Studio</NuxtLink>
        <h1 class="mt-1 text-2xl font-bold tracking-[-0.04em] text-slate-900">{{ title }}</h1>
      </div>
      <div class="flex items-center gap-2">
        <button class="btn btn-outline" @click="router.push('/dashboard/studio')">Cancel</button>
        <button class="btn btn-primary" :disabled="saving" @click="save">{{ saving ? 'Saving…' : 'Save' }}</button>
      </div>
    </div>

    <div class="grid gap-5 lg:grid-cols-[1.35fr_.65fr]">
      <section class="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <label class="field-label">Title</label>
          <input v-model="form.title" class="input" :placeholder="`${labels[type]} title`" />
        </div>
        <div>
          <label class="field-label">{{ type === 'chat' ? 'Opening message' : type === 'note' ? 'Note' : 'Description' }}</label>
          <textarea v-model="form.body" rows="10" class="textarea" :placeholder="type === 'note' ? 'Share a short thought…' : 'Write the details…'" />
        </div>

        <div v-if="type === 'live'" class="grid gap-3 sm:grid-cols-2">
          <div>
            <label class="field-label">Stream URL</label>
            <input v-model="form.streamUrl" class="input" placeholder="https://youtube.com/live/..." />
          </div>
          <div>
            <label class="field-label">Starts at</label>
            <input v-model="form.scheduledAt" type="datetime-local" class="input" />
          </div>
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <div>
            <label class="field-label">Cover image</label>
            <button class="input flex items-center justify-between text-left text-slate-500" @click="coverInput?.click()">
              <span class="truncate">{{ form.coverImage ? 'Replace cover' : 'Upload cover' }}</span>
              <Icon :name="uploadingCover ? 'lucide:loader-2' : 'lucide:image-plus'" class="h-4 w-4" :class="{ 'animate-spin': uploadingCover }" />
            </button>
            <input ref="coverInput" type="file" accept="image/*" class="hidden" @change="uploadCover" />
          </div>
          <div>
            <label class="field-label">Media URL</label>
            <input v-model="form.mediaUrl" class="input" placeholder="Optional audio or video URL" />
          </div>
        </div>

        <div v-if="form.coverImage" class="overflow-hidden rounded-xl border border-slate-200">
          <img :src="form.coverImage" alt="Cover" class="h-40 w-full object-cover" />
        </div>
      </section>

      <aside class="space-y-4">
        <section class="rounded-2xl border border-slate-200 bg-white p-4">
          <label class="field-label">Status</label>
          <SelectInput v-model="form.status" :options="statusOptions" />
          <div class="mt-3">
            <label class="field-label">Participants</label>
            <input v-model="participantsInput" class="input" placeholder="Comma-separated names" />
          </div>
          <div class="mt-3">
            <label class="field-label">Tags</label>
            <input v-model="tagsInput" class="input" placeholder="Comma-separated tags" />
          </div>
          <div v-if="type === 'recording'" class="mt-3">
            <label class="field-label">Duration (minutes)</label>
            <input v-model.number="form.duration" type="number" min="0" class="input" />
          </div>
        </section>
        <p class="px-1 text-[10px] leading-5 text-slate-400">Published items appear on the public site immediately.</p>
      </aside>
    </div>
  </div>
</template>
