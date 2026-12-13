<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const props = withDefaults(defineProps<{
  modelValue: string
  options: Array<{ label: string; value: string; disabled?: boolean }>
  placeholder?: string
  icon?: string
}>(), {
  placeholder: 'Select',
  icon: '',
})

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const open = ref(false)
const root = ref<HTMLElement | null>(null)
const selected = computed(() => props.options.find(option => option.value === props.modelValue))
const choose = (value: string) => {
  emit('update:modelValue', value)
  open.value = false
}
const onDocumentClick = (event: MouseEvent) => {
  if (root.value && !root.value.contains(event.target as Node)) open.value = false
}
onMounted(() => document.addEventListener('click', onDocumentClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick))
</script>

<template>
  <div ref="root" class="relative min-w-0 w-full">
    <button type="button" class="flex h-9 w-full items-center gap-2 rounded border border-white/10 bg-white/[0.04] px-2.5 text-left text-[9px] text-white/65 outline-none transition hover:border-white/20" @click.stop="open = !open">
      <Icon v-if="icon" :name="icon" class="h-3.5 w-3.5 shrink-0 text-white/45" />
      <span class="min-w-0 flex-1 truncate">{{ selected?.label || placeholder }}</span>
      <Icon name="lucide:chevron-down" class="h-3 w-3 shrink-0 text-white/30 transition-transform" :class="{ 'rotate-180': open }" />
    </button>
    <div v-if="open" class="absolute left-0 right-0 top-[calc(100%+5px)] z-30 max-h-48 overflow-y-auto rounded-lg border border-white/10 bg-[#26272b] p-1 shadow-2xl">
      <button v-for="option in options" :key="option.value" type="button" class="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-[9.5px] text-white/60 transition hover:bg-white/10 hover:text-white disabled:opacity-30" :disabled="option.disabled" @click="choose(option.value)">
        <span class="truncate">{{ option.label }}</span>
        <Icon v-if="option.value === modelValue" name="lucide:check" class="h-3 w-3 shrink-0 text-[#7fb4d4]" />
      </button>
    </div>
  </div>
</template>
