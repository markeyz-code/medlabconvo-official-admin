<template>
  <div class="rich-text-editor">
    <div v-if="editor" class="flex flex-wrap items-center gap-0.5 border-b border-slate-100 bg-white px-0 py-1.5 sm:flex-nowrap">
      <button type="button" @mousedown.prevent="editor.chain().focus().toggleBold().run()" :class="btnClass(editor.isActive('bold'))" title="Bold">
        <Icon name="lucide:bold" class="h-4 w-4" />
      </button>
      <button type="button" @mousedown.prevent="editor.chain().focus().toggleItalic().run()" :class="btnClass(editor.isActive('italic'))" title="Italic">
        <Icon name="lucide:italic" class="h-4 w-4" />
      </button>
      <button type="button" @mousedown.prevent="editor.chain().focus().toggleUnderline().run()" :class="btnClass(editor.isActive('underline'))" title="Underline">
        <Icon name="lucide:underline" class="h-4 w-4" />
      </button>

      <span class="mx-1 h-4 w-px shrink-0 bg-slate-200" />

      <button type="button" @mousedown.prevent="editor.chain().focus().toggleHeading({ level: 1 }).run()" :class="btnClass(editor.isActive('heading', { level: 1 }))" title="Heading 1">
        <span class="text-[11px] font-bold">H1</span>
      </button>
      <button type="button" @mousedown.prevent="editor.chain().focus().toggleHeading({ level: 2 }).run()" :class="btnClass(editor.isActive('heading', { level: 2 }))" title="Heading 2">
        <span class="text-[11px] font-bold">H2</span>
      </button>
      <button type="button" @mousedown.prevent="editor.chain().focus().toggleHeading({ level: 3 }).run()" :class="btnClass(editor.isActive('heading', { level: 3 }))" title="Heading 3">
        <span class="text-[11px] font-bold">H3</span>
      </button>

      <span class="mx-1 h-4 w-px shrink-0 bg-slate-200" />

      <button type="button" @mousedown.prevent="editor.chain().focus().toggleBulletList().run()" :class="btnClass(editor.isActive('bulletList'))" title="Bulleted list">
        <Icon name="lucide:list" class="h-4 w-4" />
      </button>
      <button type="button" @mousedown.prevent="editor.chain().focus().toggleOrderedList().run()" :class="btnClass(editor.isActive('orderedList'))" title="Numbered list">
        <Icon name="lucide:list-ordered" class="h-4 w-4" />
      </button>
      <button type="button" @mousedown.prevent="editor.chain().focus().toggleBlockquote().run()" :class="btnClass(editor.isActive('blockquote'))" title="Blockquote">
        <Icon name="lucide:quote" class="h-4 w-4" />
      </button>

      <span class="mx-1 h-4 w-px shrink-0 bg-slate-200" />

      <button type="button" @mousedown.prevent="setLink" :class="btnClass(editor.isActive('link'))" title="Insert link">
        <Icon name="lucide:link-2" class="h-4 w-4" />
      </button>
      <button type="button" :disabled="uploadingImage" :class="btnClass(false)" title="Insert image" @click="triggerImageUpload">
        <Icon :name="uploadingImage ? 'lucide:loader-2' : 'lucide:image-plus'" class="h-4 w-4" :class="{ 'animate-spin': uploadingImage }" />
      </button>

      <span class="ml-auto flex items-center gap-0.5 pl-2">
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
import { onBeforeUnmount, watch } from 'vue'
import { useEditor, EditorContent } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import Link from '@tiptap/extension-link'
import TextAlign from '@tiptap/extension-text-align'
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import PromptModal from '@/components/PromptModal.vue'
import { ref } from 'vue'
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
const { singleUploadFile, loading: uploadingImage } = useSingleUploadFile()
const previousUrl = ref('')

const editor = useEditor({
  content: props.modelValue || '',
  extensions: [
    StarterKit,
    Underline,
    Link.configure({ openOnClick: false, HTMLAttributes: { class: 'text-[#27628C] underline' } }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Image.configure({ inline: false, allowBase64: false, HTMLAttributes: { class: 'rounded-xl max-w-full my-6 border border-slate-100' } }),
    Placeholder.configure({ placeholder: props.placeholder }),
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
.ProseMirror h1 { font-size: 2rem; font-weight: 700; line-height: 1.15; margin: 1.6em 0 0.6em; letter-spacing: -0.035em; }
.ProseMirror h2 { font-size: 1.5rem; font-weight: 700; line-height: 1.2; margin: 1.5em 0 0.5em; letter-spacing: -0.025em; }
.ProseMirror h3 { font-size: 1.2rem; font-weight: 700; line-height: 1.3; margin: 1.4em 0 0.45em; }
.ProseMirror p { margin: 0.8em 0; }
.ProseMirror ul { list-style: disc; padding-left: 1.5em; margin: 0.8em 0; }
.ProseMirror ol { list-style: decimal; padding-left: 1.5em; margin: 0.8em 0; }
.ProseMirror li { margin: 0.3em 0; }
.ProseMirror blockquote { border-left: 3px solid #27628C; padding-left: 1.1em; margin: 1.4em 0; color: #526a78; font-style: italic; }
.ProseMirror pre { background: #1e293b; color: #e2e8f0; border-radius: 0.5rem; padding: 1em; font-family: monospace; font-size: 0.875rem; overflow-x: auto; }
.ProseMirror code { background: #f1f5f9; padding: 0.15em 0.3em; border-radius: 0.25rem; font-size: 0.875rem; }
.ProseMirror hr { border: none; border-top: 1px solid #e2e8f0; margin: 2em 0; }
.ProseMirror a { color: #27628C; text-decoration: underline; text-underline-offset: 2px; }
.ProseMirror img { border-radius: 0.6rem; border: 1px solid #e8eef2; margin: 1.5em 0; max-width: 100%; }
.ProseMirror img.ProseMirror-selectednode { outline: 2px solid #27628C; outline-offset: 2px; }
</style>
