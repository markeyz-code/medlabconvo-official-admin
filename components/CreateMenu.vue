<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useUser } from '@/composables/modules/auth/user'

const { hasPermission } = useUser()
const open = ref(false)
const root = ref<HTMLElement | null>(null)

const items = [
  { label: 'Article', description: 'Long-form Journo piece', icon: 'lucide:file-text', to: '/dashboard/journo/create', permission: 'convostack:create' },
  { label: 'Video', description: 'Publish a LabCast video', icon: 'lucide:video', to: '/dashboard/labcast?create=video', permission: 'labcast:create' },
  { label: 'Podcast', description: 'Publish a LabCast episode', icon: 'lucide:mic', to: '/dashboard/labcast?create=podcast', permission: 'labcast:create' },
  { label: 'Note', description: 'Short thought or update', icon: 'lucide:sticky-note', to: '/dashboard/studio/create?type=note', permission: 'studio:create' },
  { label: 'Chat thread', description: 'Start a conversation', icon: 'lucide:messages-square', to: '/dashboard/studio/create?type=chat', permission: 'studio:create' },
  { label: 'Live video', description: 'Schedule or go live', icon: 'lucide:radio', to: '/dashboard/studio/create?type=live', permission: 'studio:create' },
  { label: 'Recording studio', description: 'Go live and record with guests', icon: 'lucide:circle-dot', to: '/dashboard/studio/live-studio', permission: 'studio:create' },
]

const allowed = computed(() => items.filter(item => hasPermission(item.permission)))

const close = () => { open.value = false }
const onDocumentClick = (event: MouseEvent) => {
  if (root.value && !root.value.contains(event.target as Node)) close()
}
onMounted(() => document.addEventListener('click', onDocumentClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick))
</script>

<template>
  <div ref="root" class="relative">
    <button type="button" class="create-trigger" @click.stop="open = !open">
      <Icon name="lucide:plus" class="h-4 w-4" />
      <span>Create</span>
      <Icon name="lucide:chevron-down" class="h-3.5 w-3.5 opacity-70" />
    </button>
    <Transition name="fade">
      <div v-if="open" class="create-panel">
        <p class="create-eyebrow">Create something</p>
        <NuxtLink v-for="item in allowed" :key="item.label" :to="item.to" class="create-item" @click="close">
          <span class="create-icon"><Icon :name="item.icon" class="h-4 w-4" /></span>
          <span class="min-w-0">
            <span class="block text-[11.5px] font-semibold text-slate-800">{{ item.label }}</span>
            <span class="block text-[9px] text-slate-400">{{ item.description }}</span>
          </span>
        </NuxtLink>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.create-trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 12px;
  border-radius: 8px;
  background: #27628c;
  color: #fff;
  font-size: 11.5px;
  font-weight: 700;
  white-space: nowrap;
  transition: background 0.15s;
}
.create-trigger:hover { background: #1f5378; }
.create-panel {
  position: absolute;
  right: 0;
  top: calc(100% + 8px);
  z-index: 70;
  width: 258px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #fff;
  padding: 6px;
  box-shadow: 0 16px 40px rgba(10, 32, 43, 0.16);
}
.create-eyebrow {
  padding: 5px 8px 6px;
  color: #94a3b8;
  font-size: 8px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.create-item {
  display: flex;
  align-items: center;
  gap: 9px;
  border-radius: 6px;
  padding: 7px 8px;
  transition: background 0.12s;
}
.create-item:hover { background: #f5f8fa; }
.create-icon {
  display: flex;
  height: 28px;
  width: 28px;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border-radius: 7px;
  background: #eef5f9;
  color: #27628c;
}
@media (max-width: 640px) {
  .create-trigger span { display: none; }
  .create-trigger { padding: 0 9px; }
}
</style>
