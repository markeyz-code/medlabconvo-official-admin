<template>
  <div class="min-h-screen bg-white">
    <header class="editor-topbar z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div class="mx-auto flex min-h-14 max-w-[1560px] flex-wrap items-center gap-2 px-4 py-2 sm:flex-nowrap sm:px-6 sm:py-0">
        <button
          type="button"
          class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-800"
          title="Back to Journo"
          @click="$emit('cancel')"
        >
          <Icon name="lucide:arrow-left" class="h-4 w-4" />
        </button>

        <div class="flex min-w-0 items-center gap-2.5">
          <span class="hidden text-[10px] font-bold uppercase tracking-[0.14em] text-[#27628C] sm:inline">Journo</span>
          <span class="hidden h-4 w-px bg-slate-200 sm:block" />
          <h1 class="truncate text-[13px] font-semibold text-slate-900">{{ publication ? 'Edit publication' : 'New publication' }}</h1>
          <span :class="['shrink-0 rounded-full px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.08em]', displayStatus === 'Published' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700']">
            {{ displayStatus }}
          </span>
        </div>

        <div class="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            class="btn btn-ghost hidden sm:inline-flex"
            :class="showSettings ? 'bg-slate-100 text-slate-800' : ''"
            :aria-expanded="showSettings"
            @click="showSettings = !showSettings"
          >
            <Icon name="lucide:settings-2" class="h-3.5 w-3.5" />
            Settings
          </button>
          <a
            v-if="publication?.slug"
            :href="`https://www.medlabconvo.com/journo/${publication.slug}`"
            target="_blank"
            rel="noopener noreferrer"
            class="btn btn-ghost hidden md:inline-flex"
          >
            <Icon name="lucide:eye" class="h-3.5 w-3.5" />
            Preview
          </a>
          <button type="button" class="btn btn-outline" :disabled="!isValid || saving" @click="handleSave('draft')">
            Save draft
          </button>
          <button type="button" class="btn btn-primary" :disabled="!isValid || saving" @click="handleSave('published')">
            <Icon :name="saving ? 'lucide:loader-2' : 'lucide:send'" class="h-3.5 w-3.5" :class="{ 'animate-spin': saving }" />
            {{ saving ? 'Saving…' : publication?.status === 'published' ? 'Update' : 'Publish' }}
          </button>
          <button type="button" class="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 sm:hidden" title="Settings" @click="showSettings = !showSettings">
            <Icon name="lucide:settings-2" class="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>

    <div class="mx-auto flex max-w-[1560px] flex-col xl:flex-row">
      <main class="min-w-0 flex-1">
        <div class="mx-auto w-full max-w-[820px] px-5 pb-24 pt-7 sm:px-7 lg:px-8 lg:pt-10">
          <!-- Cover -->
          <div v-if="form.coverImage" class="group relative aspect-[21/8] max-h-[300px] overflow-hidden rounded-lg bg-slate-100">
            <img :src="form.coverImage" :alt="form.title || 'Cover'" class="h-full w-full object-cover" />
            <div class="absolute inset-0 bg-slate-950/0 transition group-hover:bg-slate-950/20" />
            <div class="absolute right-2 top-2 flex items-center gap-1.5 opacity-0 transition group-hover:opacity-100">
              <button type="button" class="btn btn-outline !bg-white/95" @click="triggerCoverUpload">Change</button>
              <button type="button" class="btn btn-danger" @click="form.coverImage = ''">Remove</button>
            </div>
          </div>

          <div v-else-if="uploadingCover" class="flex aspect-[21/8] max-h-[220px] items-center justify-center gap-2 rounded-lg border border-[#27628C]/20 bg-[#f8fbfd]">
            <span class="h-4 w-4 animate-spin rounded-full border-2 border-[#27628C]/20 border-t-[#27628C]" />
            <span class="text-[11px] font-semibold text-[#27628C]">Uploading cover…</span>
          </div>

          <button v-else type="button" class="group flex w-full items-center gap-3 rounded-lg border border-dashed border-slate-300 px-3.5 py-3 text-left transition hover:border-[#27628C]/50 hover:bg-[#f8fbfd]" @click="triggerCoverUpload">
            <span class="flex h-8 w-8 items-center justify-center rounded-md bg-slate-50 text-slate-400 transition group-hover:bg-white group-hover:text-[#27628C]">
              <Icon name="lucide:image-plus" class="h-4 w-4" />
            </span>
            <span class="min-w-0">
              <span class="block text-[11px] font-semibold text-slate-700">Add a cover image</span>
              <span class="block text-[9.5px] text-slate-400">Wide landscape images work best</span>
            </span>
            <span class="ml-auto hidden text-[9px] font-medium text-slate-300 sm:block">21:9 · optional</span>
          </button>
          <input ref="coverInputRef" type="file" accept="image/*" class="hidden" @change="handleCoverUpload" />

          <!-- Writing canvas -->
          <div class="mt-7">
            <div class="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.12em] text-[#27628C]">
              <span class="h-1 w-1 rounded-full bg-[#DE6129]" />
              Journo publication
            </div>

            <textarea
              ref="titleRef"
              v-model="form.title"
              rows="1"
              placeholder="Title"
              class="editor-title"
              aria-label="Post title"
              @input="resizeTitle"
            />
            <input
              v-model="form.subtitle"
              type="text"
              placeholder="Add a subtitle…"
              class="editor-subtitle"
              aria-label="Post subtitle"
            />

            <div class="mt-6 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
              <span class="flex h-6 w-6 items-center justify-center rounded-full bg-[#27628C] text-[9px] font-bold text-white">
                {{ (form.authors?.[0] || currentAuthor).charAt(0).toUpperCase() }}
              </span>
              <span class="font-semibold text-slate-600">{{ form.authors?.join(', ') || currentAuthor }}</span>
              <span class="text-slate-300">·</span>
              <span>{{ displayStatus }}</span>
              <span class="ml-auto inline-flex items-center gap-1"><Icon name="lucide:clock" class="h-3 w-3" />{{ computedReadTime }} min read</span>
            </div>

            <div class="mt-7">
              <RichTextEditor v-model="form.bodyHtml" placeholder="Tell your story…" class="editor-body" />
            </div>

            <div class="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-[9.5px] text-slate-400">
              <span>{{ wordCount }} words</span>
              <span>{{ computedReadTime }} min read</span>
            </div>
          </div>
        </div>
      </main>

      <!-- Settings rail -->
      <aside v-if="showSettings" class="w-full shrink-0 border-t border-slate-200 bg-[#fbfcfc] xl:w-[320px] xl:border-l xl:border-t-0">
        <div class="editor-sidebar-inner">
          <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <p class="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400">Publication settings</p>
              <p class="mt-0.5 text-[10px] text-slate-400">Control how this piece appears and travels.</p>
            </div>
            <button type="button" class="text-slate-400 hover:text-slate-700 xl:hidden" title="Close settings" @click="showSettings = false">
              <Icon name="lucide:x" class="h-4 w-4" />
            </button>
          </div>

          <section class="border-b border-slate-200 px-5 py-5">
            <div class="flex items-center justify-between">
              <p class="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">Publishing</p>
              <span :class="['rounded-full px-1.5 py-0.5 text-[8px] font-bold uppercase', displayStatus === 'Published' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700']">{{ displayStatus }}</span>
            </div>
            <div class="mt-3.5 space-y-3.5">
              <div>
                <label class="field-label">Category</label>
                <input v-model="form.category" type="text" class="input" placeholder="e.g. Careers" />
              </div>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="field-label">Read time</label>
                  <div class="input flex items-center text-slate-500">{{ computedReadTime }} min</div>
                </div>
                <div>
                  <label class="field-label">Words</label>
                  <div class="input flex items-center text-slate-400">{{ wordCount }}</div>
                </div>
              </div>
              <div>
                <label class="field-label">Social preview excerpt</label>
                <textarea v-model="form.excerpt" rows="3" class="textarea" placeholder="Optional. Generated from the post if left empty." />
              </div>
            </div>
          </section>

          <section class="border-b border-slate-200 px-5 py-5">
            <button type="button" class="flex w-full items-start justify-between gap-3 text-left" @click="form.sendAsNewsletter = !form.sendAsNewsletter">
              <span>
                <span class="block text-[11px] font-semibold text-slate-800">Email subscribers</span>
                <span class="mt-0.5 block text-[9.5px] leading-4 text-slate-400">Send this publication to active Journo subscribers on publish.</span>
              </span>
              <span :class="['mt-0.5 flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition', form.sendAsNewsletter ? 'bg-[#27628C]' : 'bg-slate-200']">
                <span :class="['h-3 w-3 rounded-full bg-white shadow-sm transition-transform', form.sendAsNewsletter ? 'translate-x-3' : 'translate-x-0']" />
              </span>
            </button>
          </section>

          <section class="border-b border-slate-200 px-5 py-5">
            <div class="flex items-center justify-between gap-3">
              <div>
                <p class="text-[11px] font-semibold text-slate-800">Discussion</p>
                <p class="mt-0.5 text-[9.5px] leading-4 text-slate-400">Let readers respond to this publication.</p>
              </div>
              <button type="button" role="switch" :aria-checked="form.commentsEnabled" class="discussion-switch" :class="{ 'is-on': form.commentsEnabled }" @click="form.commentsEnabled = !form.commentsEnabled">
                <span class="discussion-knob" />
              </button>
            </div>
            <div v-if="form.commentsEnabled" class="mt-3">
              <label class="field-label">Comment order</label>
              <SelectInput v-model="form.commentOrder" :options="commentOrderOptions" />
            </div>
          </section>

          <section class="border-b border-slate-200 px-5 py-5">
            <p class="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">Send test email</p>
            <div class="mt-2.5 flex items-center gap-2">
              <input v-model="testEmail" type="email" class="input min-w-0 flex-1" placeholder="your@email.com" />
              <button type="button" class="btn btn-primary !px-3" :disabled="sendingTest || !testEmail" @click="sendTestEmail">{{ sendingTest ? 'Sending…' : 'Send' }}</button>
            </div>
            <p class="mt-2 text-[9px] leading-4 text-slate-400">Send a preview of the publication email to yourself before publishing.</p>
          </section>

          <section class="border-b border-slate-200 px-5 py-5">
            <p class="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">People &amp; topics</p>
            <div class="mt-3.5 space-y-3.5">
              <div>
                <label class="field-label">Authors</label>
                <input v-model="authorsInput" type="text" class="input" placeholder="Comma-separated names" />
                <div v-if="form.authors.length" class="mt-2 flex flex-wrap gap-1">
                  <span v-for="(author, i) in form.authors" :key="author" class="inline-flex items-center gap-1 rounded-md bg-[#27628C]/5 px-1.5 py-0.5 text-[9px] font-semibold text-[#27628C]">
                    {{ author }}
                    <button type="button" class="text-[#27628C]/50 hover:text-rose-500" @click="form.authors.splice(i, 1); authorsInput = form.authors.join(', ')"><Icon name="lucide:x" class="h-2.5 w-2.5" /></button>
                  </span>
                </div>
              </div>
              <div>
                <label class="field-label">Tags</label>
                <input v-model="tagsInput" type="text" class="input" placeholder="Comma-separated tags" />
                <div v-if="form.tags.length" class="mt-2 flex flex-wrap gap-1">
                  <span v-for="(tag, i) in form.tags" :key="tag" class="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">
                    {{ tag }}
                    <button type="button" class="text-slate-400 hover:text-rose-500" @click="form.tags.splice(i, 1); tagsInput = form.tags.join(', ')"><Icon name="lucide:x" class="h-2.5 w-2.5" /></button>
                  </span>
                </div>
              </div>
            </div>
          </section>

          <details class="group border-b border-slate-200">
            <summary class="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">
              SEO &amp; metadata
              <Icon name="lucide:chevron-down" class="h-3 w-3 transition group-open:rotate-180" />
            </summary>
            <div class="space-y-3 px-5 pb-5">
              <div>
                <label class="field-label">SEO title</label>
                <input v-model="form.metaTitle" type="text" class="input" placeholder="Optional override" />
              </div>
              <div>
                <label class="field-label">Meta description</label>
                <textarea v-model="form.metaDescription" rows="2" class="textarea" placeholder="Optional override" />
              </div>
              <div>
                <label class="field-label">Canonical URL</label>
                <input v-model="form.canonicalUrl" type="url" class="input" placeholder="Optional" />
              </div>
            </div>
          </details>

          <section v-if="publication?._id" class="border-b border-slate-200 px-5 py-5">
            <p class="text-[9px] font-bold uppercase tracking-[0.12em] text-rose-400">Danger zone</p>
            <button type="button" class="mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[10px] font-semibold text-rose-600 transition hover:bg-rose-100" @click="emit('delete')">
              <Icon name="lucide:trash-2" class="h-3.5 w-3.5" />
              Delete publication
            </button>
          </section>

          <p class="px-5 py-4 text-[9px] leading-4 text-slate-400">Changes are saved when you choose Save draft or Publish.</p>
        </div>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, computed, watch, watchEffect, onMounted, nextTick } from 'vue'
import { useCustomToast } from '@/composables/core/useCustomToast'
import { useSingleUploadFile } from '@/composables/core/useSingleUpload'
import RichTextEditor from './RichTextEditor.vue'
import SelectInput from '@/components/ui/SelectInput.vue'
import { useUser } from '@/composables/modules/auth/user'
import { convostack_api } from '@/api_factory/modules/convostack'

interface Props {
  publication?: any
  saving?: boolean
}

const props = defineProps<Props>()
const emit = defineEmits(['save', 'cancel', 'delete'])
const { showToast } = useCustomToast()
const { user } = useUser()
const currentAuthor = computed(() => `${user.value?.firstName || ''} ${user.value?.lastName || ''}`.trim() || user.value?.email?.split('@')[0] || 'MedLabConvo Editorial')
const { singleUploadFile } = useSingleUploadFile()

const showSettings = ref(true)
const titleRef = ref<HTMLTextAreaElement | null>(null)
const coverInputRef = ref<HTMLInputElement | null>(null)
const blockImageElements = ref<Record<number, HTMLInputElement | null>>({})
const uploadingCover = ref(false)
const testEmail = ref('')
const sendingTest = ref(false)
const blockUploading = reactive<Record<number, boolean>>({})

const form = reactive({
  title: '',
  subtitle: '',
  excerpt: '',
  coverImage: '',
  contentBlocks: [] as { type: string; content: string; caption: string }[],
  tags: [] as string[],
  category: '',
  status: 'draft',
  readTime: 5,
  metaTitle: '',
  metaDescription: '',
  authors: [] as string[],
  sendAsNewsletter: true,
  bodyHtml: '',
  substackId: null as number | null,
  canonicalUrl: '',
  commentsEnabled: true,
  commentOrder: 'top',
})

const resizeTitle = () => {
  const el = titleRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}

onMounted(() => {
  if (typeof window !== 'undefined' && window.innerWidth < 1280) showSettings.value = false
  nextTick(resizeTitle)
})

watch(() => form.title, () => nextTick(resizeTitle))

const commentOrderOptions = [
  { label: 'Top comments first', value: 'top' },
  { label: 'Newest comments first', value: 'newest' },
  { label: 'Oldest comments first', value: 'oldest' },
]

const tagsInput = ref('')
const authorsInput = ref('')

watch(tagsInput, (val) => {
  form.tags = val.split(',').map(t => t.trim()).filter(t => t.length > 0)
})

watch(authorsInput, (val) => {
  form.authors = val.split(',').map(a => a.trim()).filter(a => a.length > 0)
})


watchEffect(() => {
  if (props.publication) {
    Object.assign(form, {
      title: props.publication.title || '',
      subtitle: props.publication.subtitle || '',
      excerpt: props.publication.excerpt || '',
      coverImage: props.publication.coverImage || '',
      contentBlocks: (props.publication.contentBlocks || []).map((b: any) => ({ ...b })),
      tags: props.publication.tags || [],
      category: props.publication.category || '',
      status: props.publication.status || 'draft',
      readTime: props.publication.readTime || 5,
      metaTitle: props.publication.metaTitle || '',
      metaDescription: props.publication.metaDescription || '',
      authors: props.publication.authors?.length ? props.publication.authors : [currentAuthor.value],
      sendAsNewsletter: props.publication.status !== 'published',
      bodyHtml: props.publication.bodyHtml || '',
      substackId: props.publication.substackId || null,
      canonicalUrl: props.publication.canonicalUrl || '',
      commentsEnabled: props.publication.commentsEnabled !== false,
      commentOrder: props.publication.commentOrder || 'top',
    })
    tagsInput.value = (props.publication.tags || []).join(', ')
    authorsInput.value = (props.publication.authors?.length ? props.publication.authors : [currentAuthor.value]).join(', ')
  } else {
    Object.assign(form, {
      title: '', subtitle: '', excerpt: '', coverImage: '', contentBlocks: [], tags: [], category: '',
      status: 'draft', readTime: 5, metaTitle: '', metaDescription: '', authors: [currentAuthor.value],
      sendAsNewsletter: true, bodyHtml: '', substackId: null, canonicalUrl: '',
      commentsEnabled: true, commentOrder: 'top',
    })
    tagsInput.value = ''
    authorsInput.value = currentAuthor.value
  }
})


const plainBody = computed(() => (form.bodyHtml || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim())
const wordCount = computed(() => plainBody.value ? plainBody.value.split(/\s+/).filter(Boolean).length : 0)
const computedReadTime = computed(() => Math.max(1, Math.round(wordCount.value / 220)))
const displayStatus = computed(() => form.status === 'published' ? 'Published' : form.status === 'in_review' ? 'In review' : form.status === 'archived' ? 'Archived' : 'Draft')
const isValid = computed(() => form.title.trim().length > 0)

// Block operations
const addBlock = (type: string) => {
  form.contentBlocks.push({ type, content: '', caption: '' })
}

const removeBlock = (index: number) => {
  form.contentBlocks.splice(index, 1)
}

const moveBlock = (index: number, direction: number) => {
  const target = index + direction
  if (target < 0 || target >= form.contentBlocks.length) return
  const temp = form.contentBlocks[index]
  form.contentBlocks[index] = form.contentBlocks[target]
  form.contentBlocks[target] = temp
}

// --- REAL IMAGE UPLOADS ---

const triggerCoverUpload = () => coverInputRef.value?.click()

const handleCoverUpload = async (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  uploadingCover.value = true
  try {
    const res = await singleUploadFile(file)
    if (res?.url) {
      form.coverImage = res.url
      showToast({ title: 'Success', message: 'Cover image uploaded', toastType: 'success', duration: 2000 })
    }
  } catch (err) {
    showToast({ title: 'Error', message: 'Cover upload failed', toastType: 'error' })
  } finally {
    uploadingCover.value = false
    if (coverInputRef.value) coverInputRef.value.value = ''
  }
}

const setBlockImageRef = (index: number, el: any) => {
  if (el) blockImageElements.value[index] = el as HTMLInputElement
}

const triggerBlockImageUpload = (index: number) => {
  blockImageElements.value[index]?.click()
}

const handleBlockImageUpload = async (e: Event, index: number) => {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  blockUploading[index] = true
  try {
    const res = await singleUploadFile(file)
    if (res?.url) {
      form.contentBlocks[index].content = res.url
      showToast({ title: 'Success', message: 'Image uploaded', toastType: 'success', duration: 2000 })
    }
  } catch (err) {
    showToast({ title: 'Error', message: 'Image upload failed', toastType: 'error' })
  } finally {
    blockUploading[index] = false
  }
}

// Video helpers
const isEmbeddableVideo = (url: string) => {
  return url?.includes('youtube.com') || url?.includes('youtu.be') || url?.includes('vimeo.com')
}

const getEmbedUrl = (url: string) => {
  if (url.includes('youtube.com/watch?v=')) {
    const id = url.split('v=')[1]?.split('&')[0]
    return `https://www.youtube.com/embed/${id}`
  }
  if (url.includes('youtu.be/')) {
    const id = url.split('youtu.be/')[1]?.split('?')[0]
    return `https://www.youtube.com/embed/${id}`
  }
  if (url.includes('vimeo.com/')) {
    const id = url.split('vimeo.com/')[1]?.split('?')[0]
    return `https://player.vimeo.com/video/${id}`
  }
  return url
}

const sendTestEmail = async () => {
  if (!props.publication?._id) {
    showToast({ title: 'Save first', message: 'Save this post as a draft before sending a test.', toastType: 'error' })
    return
  }
  if (!testEmail.value) {
    showToast({ title: 'Email required', message: 'Add an email address for the test.', toastType: 'error' })
    return
  }
  sendingTest.value = true
  try {
    await convostack_api.$_send_test_email(props.publication._id, testEmail.value)
    showToast({ title: 'Test sent', message: `A test email was sent to ${testEmail.value}.`, toastType: 'success' })
  } catch (error: any) {
    showToast({ title: 'Test failed', message: error?.response?.data?.message || 'Could not send the test email.', toastType: 'error' })
  } finally {
    sendingTest.value = false
  }
}

const handleSave = (status: 'draft' | 'published') => {
  if (!isValid.value) return
  const excerpt = (form.excerpt || form.subtitle || plainBody.value || form.title).trim().slice(0, 240)
  const payload: any = {
    ...form,
    excerpt,
    readTime: computedReadTime.value,
    status,
    sendAsNewsletter: status === 'published' && form.sendAsNewsletter,
  }
  if (typeof payload.substackId !== 'number' || isNaN(payload.substackId) || payload.substackId <= 0) {
    delete payload.substackId
  }
  emit('save', payload)
}
</script>

<style scoped>
.editor-title {
  display: block;
  width: 100%;
  min-height: 0 !important;
  height: auto;
  overflow: hidden;
  resize: none;
  margin-top: 14px;
  padding: 0 !important;
  border: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  font-family: var(--mc-font-heading, inherit);
  font-size: clamp(2rem, 3.4vw, 2.7rem) !important;
  font-weight: 700 !important;
  line-height: 1.06 !important;
  letter-spacing: -0.035em !important;
  color: #0a202b !important;
}
.editor-title::placeholder { color: #c3ced5 !important; font-weight: 700 !important; }
.editor-subtitle {
  display: block;
  width: 100%;
  min-height: 0 !important;
  margin-top: 12px;
  padding: 0 !important;
  border: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  font-size: 1.1rem !important;
  font-weight: 500 !important;
  line-height: 1.55 !important;
  color: #5f7482 !important;
}
.editor-subtitle::placeholder { color: #aab9c2 !important; }
.editor-body :deep(.rich-text-editor) {
  border: 0 !important;
  border-radius: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
  overflow: visible !important;
}
.editor-body :deep(.rich-text-editor > div:first-child) {
  position: sticky;
  top: var(--mc-header-height, 64px);
  z-index: 20;
  margin: 0 0 22px;
  border: 1px solid #e8eef2;
  border-left: 0;
  border-right: 0;
  border-radius: 0;
  background: rgba(255, 255, 255, 0.96) !important;
  backdrop-filter: blur(8px);
  padding: 6px 0;
}
.editor-body :deep(.editor-content) {
  padding: 0 !important;
  min-height: 420px;
}
.editor-body :deep(.prose) {
  min-height: 420px;
  padding: 0 !important;
  max-width: none;
  font-size: 1.02rem;
  line-height: 1.85;
  color: #283f4d;
}
.editor-body :deep(.ProseMirror) { min-height: 420px; }

.discussion-switch {
  position: relative;
  flex: 0 0 40px !important;
  width: 40px !important;
  min-width: 40px !important;
  height: 22px !important;
  min-height: 22px !important;
  padding: 2px !important;
  border: 0 !important;
  border-radius: 999px !important;
  background: #dbe4ea !important;
  box-shadow: none !important;
  transition: background 0.2s ease;
}
.discussion-switch.is-on { background: #27628C !important; }
.discussion-knob {
  display: block;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.2);
  transition: transform 0.2s ease;
}
.discussion-switch.is-on .discussion-knob { transform: translateX(18px); }
</style>
