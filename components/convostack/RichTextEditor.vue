<template>
  <div class="rich-text-editor">
    <div v-if="anyMenuOpen" class="editor-sheet-backdrop sm:hidden" @click="closeMenus" />
    <div v-if="editor" class="flex flex-wrap items-center gap-1 border-b border-slate-100 bg-white px-0 py-1.5 sm:flex-nowrap">
      <div class="relative">
        <button type="button" class="editor-style-trigger" @click="showStyle = !showStyle">{{ activeStyleLabel }} <Icon name="lucide:chevron-down" class="h-3 w-3" /></button>
        <div v-if="showStyle" class="editor-menu-panel">
          <button v-for="option in styleOptions" :key="option.value" type="button" @click="setBlock(option.value); showStyle = false">{{ option.label }}</button>
        </div>
      </div>

      <span class="mx-0.5 h-4 w-px shrink-0 bg-slate-200" />

      <button type="button" @mousedown.prevent="editor.chain().focus().toggleBold().run()" :class="btnClass(editor.isActive('bold'))" title="Bold">
        <Icon name="lucide:bold" class="h-4 w-4" />
      </button>
      <button type="button" @mousedown.prevent="editor.chain().focus().toggleItalic().run()" :class="btnClass(editor.isActive('italic'))" title="Italic">
        <Icon name="lucide:italic" class="h-4 w-4" />
      </button>
      <button type="button" @mousedown.prevent="editor.chain().focus().toggleUnderline().run()" :class="btnClass(editor.isActive('underline'))" title="Underline">
        <Icon name="lucide:underline" class="h-4 w-4" />
      </button>
      <button type="button" @mousedown.prevent="editor.chain().focus().toggleStrike().run()" :class="btnClass(editor.isActive('strike'))" title="Strikethrough">
        <Icon name="lucide:strikethrough" class="h-4 w-4" />
      </button>
      <button type="button" @mousedown.prevent="editor.chain().focus().toggleCode().run()" :class="btnClass(editor.isActive('code'))" title="Inline code">
        <Icon name="lucide:code-2" class="h-4 w-4" />
      </button>

      <span class="mx-0.5 h-4 w-px shrink-0 bg-slate-200" />

      <button type="button" @mousedown.prevent="editor.chain().focus().toggleBulletList().run()" :class="btnClass(editor.isActive('bulletList'))" title="Bulleted list">
        <Icon name="lucide:list" class="h-4 w-4" />
      </button>
      <button type="button" @mousedown.prevent="editor.chain().focus().toggleOrderedList().run()" :class="btnClass(editor.isActive('orderedList'))" title="Numbered list">
        <Icon name="lucide:list-ordered" class="h-4 w-4" />
      </button>
      <button type="button" @mousedown.prevent="editor.chain().focus().toggleBlockquote().run()" :class="btnClass(editor.isActive('blockquote'))" title="Blockquote">
        <Icon name="lucide:quote" class="h-4 w-4" />
      </button>

      <span class="mx-0.5 h-4 w-px shrink-0 bg-slate-200" />

      <button type="button" @mousedown.prevent="setLink" :class="btnClass(editor.isActive('link'))" title="Insert link">
        <Icon name="lucide:link-2" class="h-4 w-4" />
      </button>
      <button type="button" :disabled="uploadingImage" :class="btnClass(false)" title="Insert image" @click="triggerImageUpload">
        <Icon :name="uploadingImage ? 'lucide:loader-2' : 'lucide:image-plus'" class="h-4 w-4" :class="{ 'animate-spin': uploadingImage }" />
      </button>

      <span class="ml-auto flex shrink-0 items-center gap-1 pl-1">
        <div class="relative">
          <button type="button" class="editor-menu-trigger" @click="showInsert = !showInsert">Insert <Icon name="lucide:chevron-down" class="h-3 w-3" /></button>
          <div v-if="showInsert" class="editor-menu-panel">
            <p class="px-2 pb-1 pt-1.5 text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400">Media</p>
            <button type="button" @click="audioInput?.click(); closeMenus()"><Icon name="lucide:headphones" class="h-3.5 w-3.5" />Upload audio</button>
            <button type="button" @click="videoInput?.click(); closeMenus()"><Icon name="lucide:video" class="h-3.5 w-3.5" />Upload video</button>
            <span class="my-1 h-px bg-slate-100" />
            <p class="px-2 pb-1 pt-1.5 text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400">Alignment</p>
            <div class="flex items-center gap-1 px-1 pb-1">
              <button type="button" class="!w-auto flex-1 justify-center" title="Align left" @click="editor?.chain().focus().setTextAlign('left').run(); closeMenus()"><Icon name="lucide:align-left" class="h-3.5 w-3.5" /></button>
              <button type="button" class="!w-auto flex-1 justify-center" title="Align center" @click="editor?.chain().focus().setTextAlign('center').run(); closeMenus()"><Icon name="lucide:align-center" class="h-3.5 w-3.5" /></button>
              <button type="button" class="!w-auto flex-1 justify-center" title="Align right" @click="editor?.chain().focus().setTextAlign('right').run(); closeMenus()"><Icon name="lucide:align-right" class="h-3.5 w-3.5" /></button>
            </div>
            <span class="my-1 h-px bg-slate-100" />
            <button type="button" @click="insertBlock('divider')"><Icon name="lucide:minus" class="h-3.5 w-3.5" />Divider</button>
            <button type="button" @click="insertBlock('code')"><Icon name="lucide:code-2" class="h-3.5 w-3.5" />Code block</button>
            <button type="button" @click="insertBlock('callout')"><Icon name="lucide:message-square-quote" class="h-3.5 w-3.5" />Callout</button>
            <span class="my-1 h-px bg-slate-100" />
            <p class="px-2 pb-1 pt-1.5 text-[8px] font-bold uppercase tracking-[0.12em] text-slate-400">Template</p>
            <button type="button" @click="applyTemplate('analysis')"><Icon name="lucide:file-text" class="h-3.5 w-3.5" />Analysis</button>
            <button type="button" @click="applyTemplate('interview')"><Icon name="lucide:mic" class="h-3.5 w-3.5" />Interview</button>
            <button type="button" @click="applyTemplate('fieldnotes')"><Icon name="lucide:notebook-pen" class="h-3.5 w-3.5" />Field notes</button>
          </div>
        </div>
        <div class="relative">
          <button type="button" class="editor-menu-trigger" @click="showButton = !showButton">Button <Icon name="lucide:chevron-down" class="h-3 w-3" /></button>
          <div v-if="showButton" class="editor-menu-panel">
            <button type="button" @click="insertCta('subscribe')"><Icon name="lucide:bell-plus" class="h-3.5 w-3.5" />Subscribe button</button>
            <button type="button" @click="insertCta('share')"><Icon name="lucide:share-2" class="h-3.5 w-3.5" />Share button</button>
            <button type="button" @click="insertCta('comment')"><Icon name="lucide:message-circle" class="h-3.5 w-3.5" />Comment button</button>
            <button type="button" @click="insertCta('custom')"><Icon name="lucide:link" class="h-3.5 w-3.5" />Custom button</button>
          </div>
        </div>
        <button type="button" @mousedown.prevent="editor.chain().focus().undo().run()" class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" title="Undo">
          <Icon name="lucide:undo-2" class="h-4 w-4" />
        </button>
        <button type="button" @mousedown.prevent="editor.chain().focus().redo().run()" class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" title="Redo">
          <Icon name="lucide:redo-2" class="h-4 w-4" />
        </button>
      </span>
    </div>

    <EditorContent :editor="editor" class="editor-content prose prose-sm max-w-none focus:outline-none" />

    <input ref="imageInput" type="file" accept="image/*" class="hidden" @change="handleImageUpload" />
    <input ref="audioInput" type="file" accept="audio/*" class="hidden" @change="handleMediaUpload($event, 'audio')" />
    <input ref="videoInput" type="file" accept="video/*" class="hidden" @change="handleMediaUpload($event, 'video')" />

    <PromptModal
      v-model="showLinkPrompt"
      title="Insert Link"
      message="Please enter the URL you want to link to."
      :initialValue="previousUrl"
      @confirm="handleLinkConfirm"
    />
  </div>
</template>


<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useEditor, EditorContent } from '@tiptap/vue-3'
import { Node } from '@tiptap/core'
import { upload_api } from '@/api_factory/core/upload'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import Link from '@tiptap/extension-link'
import TextAlign from '@tiptap/extension-text-align'
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import PromptModal from '@/components/PromptModal.vue'
import { useSingleUploadFile } from '@/composables/core/useSingleUpload'

interface Props {
  modelValue: string
  placeholder?: string
}

const props = withDefaults(defineProps<Props>(), {
  placeholder: 'Start writing your content...'
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const showLinkPrompt = ref(false)
const imageInput = ref<HTMLInputElement | null>(null)
const audioInput = ref<HTMLInputElement | null>(null)
const videoInput = ref<HTMLInputElement | null>(null)
const uploadingMedia = ref(false)
const { singleUploadFile, loading: uploadingImage } = useSingleUploadFile()
const previousUrl = ref('')
const showStyle = ref(false)
const showInsert = ref(false)
const showButton = ref(false)
const anyMenuOpen = computed(() => showStyle.value || showInsert.value || showButton.value)

const MediaBlock = Node.create({
  name: 'mediaBlock',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      src: { default: '' },
      mediaType: { default: 'audio' },
      caption: { default: '' },
    }
  },
  parseHTML() {
    return [{
      tag: 'div[data-media-block]',
      getAttrs: (element: any) => ({
        src: element.getAttribute('data-src') || '',
        mediaType: element.getAttribute('data-media-block') || 'audio',
        caption: element.getAttribute('data-caption') || '',
      }),
    }]
  },
  renderHTML({ node }) {
    const tag = node.attrs.mediaType === 'video' ? 'video' : 'audio'
    return ['div', {
      'data-media-block': node.attrs.mediaType,
      'data-src': node.attrs.src,
      'data-caption': node.attrs.caption || '',
    }, [tag, { controls: 'true', src: node.attrs.src, class: 'article-media' }]]
  },
})

const CtaButton = Node.create({
  name: 'ctaButton',
  group: 'block',
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      label: { default: 'Subscribe' },
      href: { default: 'https://www.medlabconvo.com/subscribe' },
    }
  },
  parseHTML() {
    return [{ tag: 'a[data-cta]' }]
  },
  renderHTML({ node }) {
    const href = String(node.attrs.href || '')
    const attrs: Record<string, string> = {
      class: 'journo-cta',
      href,
      'data-cta': 'true',
    }
    if (!href.startsWith('#')) {
      attrs.target = '_blank'
      attrs.rel = 'noopener noreferrer'
    }
    return ['a', attrs, node.attrs.label]
  },
})

const editor = useEditor({
  content: props.modelValue || '',
  extensions: [
    StarterKit,
    Underline,
    Link.configure({ openOnClick: false, HTMLAttributes: { class: 'text-[#27628C] underline' } }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Image.configure({ inline: false, allowBase64: false, HTMLAttributes: { class: 'rounded-xl max-w-full my-6 border border-slate-100' } }),
    Placeholder.configure({ placeholder: props.placeholder }),
    MediaBlock,
    CtaButton,
  ],
  editorProps: {
    attributes: {
      class: 'outline-none min-h-[180px]',
    },
  },
  onUpdate: () => {
    emit('update:modelValue', editor.value?.getHTML() || '')
  },
})

// Sync external changes
watch(() => props.modelValue, (val) => {
  const isSame = editor.value?.getHTML() === val
  if (!isSame && editor.value) {
    editor.value.commands.setContent(val || '', { emitUpdate: false })
  }
})


onBeforeUnmount(() => {
  editor.value?.destroy()
})

const btnClass = (active: boolean) => [
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors',
  active ? 'bg-[#27628C]/10 text-[#27628C]' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
]

const styleOptions = [
  { label: 'Text', value: 'paragraph' },
  { label: 'Heading 1', value: 'h1' },
  { label: 'Heading 2', value: 'h2' },
  { label: 'Heading 3', value: 'h3' },
  { label: 'Heading 4', value: 'h4' },
  { label: 'Quote', value: 'quote' },
  { label: 'Code block', value: 'code' },
]
const activeStyleLabel = computed(() => styleOptions.find(option => option.value === activeBlock.value)?.label || 'Text')

const activeBlock = computed(() => {
  if (!editor.value) return 'paragraph'
  if (editor.value.isActive('heading', { level: 1 })) return 'h1'
  if (editor.value.isActive('heading', { level: 2 })) return 'h2'
  if (editor.value.isActive('heading', { level: 3 })) return 'h3'
  if (editor.value.isActive('heading', { level: 4 })) return 'h4'
  if (editor.value.isActive('blockquote')) return 'quote'
  if (editor.value.isActive('codeBlock')) return 'code'
  return 'paragraph'
})

const setBlock = (value: string) => {
  if (!editor.value) return
  if (value === 'paragraph') editor.value.chain().focus().setParagraph().run()
  else if (value === 'quote') editor.value.chain().focus().toggleBlockquote().run()
  else if (value === 'code') editor.value.chain().focus().toggleCodeBlock().run()
  else editor.value.chain().focus().toggleHeading({ level: Number(value.slice(1)) as 1 | 2 | 3 | 4 }).run()
}

const closeMenus = () => {
  showStyle.value = false
  showInsert.value = false
  showButton.value = false
}

const insertBlock = (kind: 'divider' | 'code' | 'callout') => {
  if (!editor.value) return
  if (kind === 'divider') editor.value.chain().focus().setHorizontalRule().run()
  if (kind === 'code') editor.value.chain().focus().toggleCodeBlock().run()
  if (kind === 'callout') editor.value.chain().focus().insertContent('<blockquote><p><strong>Note:</strong> Add a short callout here.</p></blockquote>').run()
  closeMenus()
}

const insertCta = (kind: 'subscribe' | 'share' | 'comment' | 'custom') => {
  if (!editor.value) return
  let label = 'Subscribe to Journo'
  let href = 'https://www.medlabconvo.com/subscribe'
  if (kind === 'share') {
    label = 'Share this piece'
    href = typeof window !== 'undefined' ? window.location.href : 'https://www.medlabconvo.com/journo'
  } else if (kind === 'comment') {
    label = 'Join the conversation'
    href = '#comments'
  } else if (kind === 'custom') {
    const customLabel = window.prompt('Button label', 'Read more')
    if (!customLabel) return
    const customHref = window.prompt('Button URL', 'https://')
    if (!customHref) return
    label = customLabel
    href = customHref
  }
  editor.value.chain().focus().insertContent({ type: 'ctaButton', attrs: { label, href } }).run()
  closeMenus()
}

const templates: Record<string, string> = {
  analysis: '<h2>The context</h2><p>Set the scene and explain why this matters now.</p><h2>What the evidence says</h2><p>Bring in the data, the voices and the nuance.</p><h2>Why it matters</h2><p>Leave the reader with a clear next question.</p>',
  interview: '<h2>Meet the guest</h2><p>Introduce the person and the work they do.</p><h2>The conversation</h2><blockquote><p>Add the most striking quote from your conversation here.</p></blockquote><p>Continue the conversation.</p>',
  fieldnotes: '<p><em>Field notes from the laboratory.</em></p><h2>What I observed</h2><p>Write the detail only you could have noticed.</p><h2>What it means</h2><p>Connect the observation to the bigger picture.</p>',
}

const applyTemplate = (name: string) => {
  if (!editor.value) return
  const hasContent = editor.value.getText().trim().length > 0
  if (hasContent && !window.confirm('Replace the current body with this template?')) return
  editor.value.commands.setContent(templates[name] || '', { emitUpdate: true })
  closeMenus()
}

const triggerImageUpload = () => imageInput.value?.click()

const handleImageUpload = async (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  try {
    const response = await singleUploadFile(file)
    if (response?.url) {
      editor.value?.chain().focus().setImage({ src: response.url, alt: '' }).run()
    }
  } finally {
    if (imageInput.value) imageInput.value.value = ''
  }
}

const handleMediaUpload = async (event: Event, mediaType: 'audio' | 'video') => {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  uploadingMedia.value = true
  try {
    const formData = new FormData()
    formData.append('file', file)
    const response = await upload_api.$_upload_media(formData)
    const source = response.data?.url
    if (source) editor.value?.chain().focus().insertContent({ type: 'mediaBlock', attrs: { src: source, mediaType } }).run()
  } catch {
    // Upload errors are surfaced by the global admin network handler.
  } finally {
    uploadingMedia.value = false
    if (audioInput.value) audioInput.value.value = ''
    if (videoInput.value) videoInput.value.value = ''
  }
}

const setLink = () => {
  previousUrl.value = editor.value?.getAttributes('link').href || ''
  showLinkPrompt.value = true
}

const handleLinkConfirm = (url: string) => {
  if (url === '') {
    editor.value?.chain().focus().extendMarkRange('link').unsetLink().run()
    return
  }
  editor.value?.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
}
</script>

<style>
.rich-text-editor { background: transparent; }
.editor-style-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  height: 32px;
  min-width: 78px;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  background: #fff;
  padding: 0 8px;
  font-size: 11px;
  font-weight: 600;
  color: #475569;
  outline: none;
}
.editor-style-trigger:hover { border-color: #94a3b8; }
.editor-menu-trigger {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 8px;
  border-radius: 6px;
  color: #475569;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}
.editor-menu-trigger:hover { background: #f1f5f9; color: #0f172a; }
.editor-menu-panel {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  z-index: 60;
  width: 190px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #fff;
  padding: 4px;
  box-shadow: 0 12px 30px rgba(10, 32, 43, 0.14);
}
.editor-menu-panel button {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 8px;
  border-radius: 5px;
  padding: 7px 8px;
  text-align: left;
  font-size: 10.5px;
  color: #475569;
}
.editor-menu-panel button:hover { background: #f5f8fa; color: #0a202b; }
.editor-sheet-backdrop {
  position: fixed;
  inset: 0;
  z-index: 70;
  background: rgba(15, 23, 42, 0.36);
  backdrop-filter: blur(2px);
}
@media (max-width: 639px) {
  .editor-menu-panel {
    position: fixed !important;
    left: 0 !important;
    right: 0 !important;
    top: auto !important;
    bottom: 0 !important;
    width: 100% !important;
    max-height: 72vh;
    overflow-y: auto;
    z-index: 90 !important;
    border-radius: 18px 18px 0 0 !important;
    border-left: 0;
    border-right: 0;
    border-bottom: 0;
    padding: 10px 12px 24px !important;
    box-shadow: 0 -18px 40px rgba(10, 32, 43, 0.18) !important;
  }
  .editor-menu-panel::before {
    content: '';
    display: block;
    width: 38px;
    height: 4px;
    margin: 0 auto 10px;
    border-radius: 999px;
    background: #dbe4ea;
  }
  .editor-menu-panel button { padding: 11px 10px; font-size: 12px; }
}
.ProseMirror {
  min-height: 420px;
  outline: none;
  padding: 0;
}
.ProseMirror p.is-editor-empty:first-child::before {
  content: attr(data-placeholder);
  float: left;
  color: #aebbc4;
  pointer-events: none;
  height: 0;
}
.ProseMirror h1 { font-size: 2.25rem; font-weight: 700; line-height: 1.12; margin: 1.6em 0 0.6em; letter-spacing: -0.04em; }
.ProseMirror h2 { font-size: 1.7rem; font-weight: 700; line-height: 1.18; margin: 1.5em 0 0.5em; letter-spacing: -0.03em; }
.ProseMirror h3 { font-size: 1.35rem; font-weight: 700; line-height: 1.28; margin: 1.4em 0 0.45em; letter-spacing: -0.02em; }
.ProseMirror h4 { font-size: 1.12rem; font-weight: 700; line-height: 1.35; margin: 1.3em 0 0.4em; }
.ProseMirror p { margin: 0.8em 0; }
.ProseMirror ul { list-style: disc; padding-left: 1.5em; margin: 0.8em 0; }
.ProseMirror ol { list-style: decimal; padding-left: 1.5em; margin: 0.8em 0; }
.ProseMirror li { margin: 0.3em 0; }
.ProseMirror blockquote { border-left: 3px solid #27628C; padding-left: 1.1em; margin: 1.4em 0; color: #526a78; font-style: italic; }
.ProseMirror pre { background: #1e293b; color: #e2e8f0; border-radius: 0.5rem; padding: 1em; font-family: monospace; font-size: 0.875rem; overflow-x: auto; }
.ProseMirror code { background: #f1f5f9; padding: 0.15em 0.3em; border-radius: 0.25rem; font-size: 0.875rem; }
.ProseMirror hr { border: none; border-top: 1px solid #e2e8f0; margin: 2em 0; }
.ProseMirror a { color: #27628C; text-decoration: underline; text-underline-offset: 2px; }
.ProseMirror .journo-cta { display: inline-flex; margin: 1.25em 0; border-radius: 6px; background: #27628C; padding: 10px 16px; color: #fff !important; font-size: 12px; font-weight: 700; text-decoration: none !important; }
.ProseMirror img { border-radius: 0.6rem; border: 1px solid #e8eef2; margin: 1.5em 0; max-width: 100%; }
.ProseMirror img.ProseMirror-selectednode { outline: 2px solid #27628C; outline-offset: 2px; }
.ProseMirror [data-media-block] { margin: 1.25em 0; }
.ProseMirror .article-media { width: 100%; border-radius: 0.65rem; border: 1px solid #e8eef2; }
</style>
