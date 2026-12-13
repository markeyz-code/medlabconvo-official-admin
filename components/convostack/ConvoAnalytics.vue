<script setup lang="ts">
import { convostack_api } from '@/api_factory/modules/convostack'
import { useGetSubscriptions } from '@/composables/modules/subscriptions/useGetSubscriptions'
import { programs_api } from '@/api_factory/modules/programs'
import AdminTableLoading from '@/components/AdminTableLoading.vue'
import AdminEmptyState from '@/components/AdminEmptyState.vue'

const loading = ref(true)
const stats = ref<any>(null)
const publications = ref<any[]>([])
const comments = ref<any[]>([])
const subscriptions = ref<any[]>([])
const applications = ref<any[]>([])
const copiedLink = ref('')
const router = useRouter()

const { getSubscriptions } = useGetSubscriptions()

const load = async () => {
  loading.value = true
  try {
    const [statsRes, publicationsRes, commentsRes, subscriptionsRes, applicationsRes] = await Promise.all([
      convostack_api.$_get_studio_stats(),
      convostack_api.$_get_publications(),
      convostack_api.$_get_all_comments(),
      getSubscriptions(),
      programs_api.$_get_all_applications().catch(() => ({ data: [] })),
    ])
    stats.value = statsRes.data
    publications.value = publicationsRes.data || []
    comments.value = commentsRes.data || []
    subscriptions.value = subscriptionsRes || []
    applications.value = applicationsRes.data || []
  } catch (error) {
    console.error('Failed to load Journo analytics', error)
  } finally {
    loading.value = false
  }
}

onMounted(load)

const published = computed(() => (publications.value || []).filter(p => p.status === 'published'))
const activeSubscribers = computed(() => (subscriptions.value || []).filter((s: any) => s.isActive))
const totalViews = computed(() => stats.value?.totalViews ?? published.value.reduce((sum, p) => sum + (p.viewCount || 0), 0))
const totalLikes = computed(() => stats.value?.totalLikes ?? published.value.reduce((sum, p) => sum + (p.likesCount || 0), 0))
const totalComments = computed(() => stats.value?.totalComments ?? comments.value.length)
const averageViews = computed(() => published.value.length ? Math.round(totalViews.value / published.value.length) : 0)
const engagementRate = computed(() => totalViews.value ? (((totalLikes.value + totalComments.value) / totalViews.value) * 100) : 0)
const sourceName = (attribution: any) => {
  const source = String(attribution?.source || '').trim().toLowerCase()
  if (!source || source === 'direct') return 'Direct / unknown'
  return source.charAt(0).toUpperCase() + source.slice(1)
}

const groupSources = (items: any[]) => {
  const groups = new Map<string, number>()
  for (const item of items) {
    const key = sourceName(item.attribution)
    groups.set(key, (groups.get(key) || 0) + 1)
  }
  return [...groups.entries()]
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count)
}

const subscriberSources = computed(() => groupSources(activeSubscribers.value))
const applicationSources = computed(() => groupSources(applications.value))
const attributedSubscribers = computed(() => activeSubscribers.value.filter((s: any) => s.attribution?.source).length)
const attributedApplications = computed(() => applications.value.filter((a: any) => a.attribution?.source).length)
const sourceMax = computed(() => Math.max(1, ...subscriberSources.value.map(s => s.count)))
const applicationMax = computed(() => Math.max(1, ...applicationSources.value.map(s => s.count)))
const pageBucket = (path: string) => {
  if (!path) return 'Other / unknown'
  if (path.startsWith('/journo')) return 'Journo'
  if (path.startsWith('/lab-cast')) return 'LabCast'
  if (path.startsWith('/programs') || path.startsWith('/forms')) return 'Programmes'
  return 'Other / direct'
}
const subscriberPages = computed(() => {
  const groups = new Map<string, number>()
  for (const sub of activeSubscribers.value) {
    const key = pageBucket(sub.attribution?.landingPage || sub.attribution?.page || '')
    groups.set(key, (groups.get(key) || 0) + 1)
  }
  return [...groups.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count)
})

const campaignLinks = [
  { label: 'Instagram → Journo', url: 'https://www.medlabconvo.com/journo?utm_source=instagram&utm_medium=social&utm_campaign=journo_growth' },
  { label: 'LinkedIn → Programmes', url: 'https://www.medlabconvo.com/programs?utm_source=linkedin&utm_medium=social&utm_campaign=programmes_growth' },
  { label: 'X → LabCast', url: 'https://www.medlabconvo.com/lab-cast?utm_source=x&utm_medium=social&utm_campaign=labcast_growth' },
  { label: 'WhatsApp → Journo', url: 'https://www.medlabconvo.com/journo?utm_source=whatsapp&utm_medium=social&utm_campaign=journo_growth' },
]

const copyCampaignLink = async (url: string) => {
  try {
    await navigator.clipboard.writeText(url)
    copiedLink.value = url
    window.setTimeout(() => { copiedLink.value = '' }, 2000)
  } catch {
    // Clipboard can be blocked outside a secure context.
  }
}

const readCompletion = computed(() => {
  const averages = published.value.filter(p => p.readTime > 0)
  return averages.length ? Math.round(averages.reduce((sum, p) => sum + p.readTime, 0) / averages.length) : 0
})

const topPublications = computed(() => [...published.value]
  .sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0))
  .slice(0, 6))

const recentPublications = computed(() => [...published.value]
  .sort((a, b) => new Date(b.publishedAt || b.createdAt || 0).getTime() - new Date(a.publishedAt || a.createdAt || 0).getTime())
  .slice(0, 5))

const months = computed(() => {
  const now = new Date()
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1)
    return {
      key: `${date.getFullYear()}-${date.getMonth()}`,
      label: date.toLocaleDateString('en-US', { month: 'short' }),
      year: date.getFullYear(),
      month: date.getMonth(),
    }
  })
})

const inMonth = (value: any, target: { year: number; month: number }) => {
  if (!value) return false
  const date = new Date(value)
  return date.getFullYear() === target.year && date.getMonth() === target.month
}

const audienceSeries = computed(() => months.value.map(month => ({
  ...month,
  value: activeSubscribers.value.filter((s: any) => inMonth(s.createdAt, month)).length,
})))
const publicationSeries = computed(() => months.value.map(month => ({
  ...month,
  value: published.value.filter((p: any) => inMonth(p.publishedAt || p.createdAt, month)).length,
})))
const commentSeries = computed(() => months.value.map(month => ({
  ...month,
  value: comments.value.filter((c: any) => inMonth(c.createdAt, month)).length,
})))
const maxAudience = computed(() => Math.max(1, ...audienceSeries.value.map(item => item.value)))
const maxPublications = computed(() => Math.max(1, ...publicationSeries.value.map(item => item.value)))
const maxComments = computed(() => Math.max(1, ...commentSeries.value.map(item => item.value)))

const formatNumber = (value: number) => new Intl.NumberFormat('en-US').format(Math.round(value || 0))
const shortDate = (value: any) => value ? new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'
const engagementFor = (pub: any) => {
  const views = pub.viewCount || 0
  if (!views) return 0
  return Math.round((((pub.likesCount || 0) + (pub.commentsCount || 0)) / views) * 100)
}

const kpis = computed(() => [
  { label: 'Total reads', value: formatNumber(totalViews.value), note: 'Across all publications', icon: 'lucide:eye', tone: 'bg-[#eef5f9] text-[#27628C]' },
  { label: 'Likes', value: formatNumber(totalLikes.value), note: `${engagementRate.value.toFixed(1)}% engagement`, icon: 'lucide:heart', tone: 'bg-rose-50 text-rose-600' },
  { label: 'Comments', value: formatNumber(totalComments.value), note: 'Reader conversations', icon: 'lucide:message-square', tone: 'bg-[#f4f8fb] text-[#27628C]' },
  { label: 'Subscribers', value: formatNumber(activeSubscribers.value.length), note: 'Active email readers', icon: 'lucide:users', tone: 'bg-emerald-50 text-emerald-600' },
  { label: 'Published', value: formatNumber(published.value.length), note: `${publications.value.length - published.value.length} drafts & archived`, icon: 'lucide:newspaper', tone: 'bg-[#eef5f9] text-[#27628C]' },
  { label: 'Avg. reads / post', value: formatNumber(averageViews.value), note: `${readCompletion.value} min average read`, icon: 'lucide:bar-chart-3', tone: 'bg-amber-50 text-amber-600' },
])

const openPublication = (publication: any) => {
  if (publication?.slug) router.push(`/dashboard/journo/${publication.slug}`)
}
</script>

<template>
  <div class="space-y-5">
    <div v-if="loading" class="rounded-xl border border-slate-100 bg-white">
      <AdminTableLoading :columns="6" :rows="6" label="Loading Journo analytics" />
    </div>

    <template v-else>
      <section class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <article v-for="kpi in kpis" :key="kpi.label" class="rounded-xl border border-slate-100 bg-white p-4">
          <div class="flex items-start justify-between">
            <div>
              <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-slate-400">{{ kpi.label }}</p>
              <p class="mt-2 text-[1.55rem] font-bold leading-none tracking-[-0.04em] text-slate-900">{{ kpi.value }}</p>
            </div>
            <span :class="['flex h-8 w-8 items-center justify-center rounded-lg', kpi.tone]"><Icon :name="kpi.icon" class="h-4 w-4" /></span>
          </div>
          <p class="mt-2 text-[9.5px] text-slate-400">{{ kpi.note }}</p>
        </article>
      </section>

      <section class="grid gap-4 lg:grid-cols-[1.15fr_.85fr]">
        <div class="rounded-xl border border-slate-100 bg-white p-4">
          <div class="flex items-center justify-between">
            <div>
              <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-slate-400">Reader growth</p>
              <h2 class="mt-1 text-sm font-semibold text-slate-900">Subscribers added</h2>
            </div>
            <span class="text-[10px] font-semibold text-[#27628C]">{{ activeSubscribers.length }} total</span>
          </div>
          <div class="mt-6 flex h-40 items-end gap-2">
            <div v-for="item in audienceSeries" :key="item.key" class="flex min-w-0 flex-1 flex-col items-center gap-2">
              <span class="text-[9px] font-semibold text-slate-500">{{ item.value }}</span>
              <div class="flex h-28 w-full items-end rounded-md bg-slate-50">
                <div class="w-full rounded-md bg-[#27628C]" :style="{ height: `${Math.max(4, (item.value / maxAudience) * 100)}%` }" />
              </div>
              <span class="text-[9px] text-slate-400">{{ item.label }}</span>
            </div>
          </div>
        </div>

        <div class="space-y-4">
          <div class="rounded-xl border border-slate-100 bg-white p-4">
            <div class="flex items-center justify-between">
              <div>
                <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-slate-400">Publishing cadence</p>
                <h2 class="mt-1 text-sm font-semibold text-slate-900">Publications</h2>
              </div>
              <span class="text-[10px] text-slate-400">Last 6 months</span>
            </div>
            <div class="mt-4 space-y-2">
              <div v-for="item in publicationSeries" :key="item.key" class="flex items-center gap-2">
                <span class="w-6 text-[9px] text-slate-400">{{ item.label }}</span>
                <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-[#27628C]/75" :style="{ width: `${(item.value / maxPublications) * 100}%` }" /></div>
                <span class="w-4 text-right text-[9px] font-semibold text-slate-500">{{ item.value }}</span>
              </div>
            </div>
          </div>

          <div class="rounded-xl border border-slate-100 bg-white p-4">
            <div class="flex items-center justify-between">
              <div>
                <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-slate-400">Conversation</p>
                <h2 class="mt-1 text-sm font-semibold text-slate-900">Comments</h2>
              </div>
              <span class="text-[10px] text-slate-400">Last 6 months</span>
            </div>
            <div class="mt-4 space-y-2">
              <div v-for="item in commentSeries" :key="item.key" class="flex items-center gap-2">
                <span class="w-6 text-[9px] text-slate-400">{{ item.label }}</span>
                <div class="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-[#DE6129]/80" :style="{ width: `${(item.value / maxComments) * 100}%` }" /></div>
                <span class="w-4 text-right text-[9px] font-semibold text-slate-500">{{ item.value }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="grid gap-4 lg:grid-cols-2">
        <div class="rounded-xl border border-slate-100 bg-white p-4">
          <div class="flex items-start justify-between gap-3">
            <div>
              <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-slate-400">Acquisition</p>
              <h2 class="mt-1 text-sm font-semibold text-slate-900">Subscriber sources</h2>
            </div>
            <span class="text-[9.5px] text-slate-400">{{ attributedSubscribers }} tagged</span>
          </div>
          <div class="mt-4 space-y-3">
            <div v-for="item in subscriberSources" :key="item.source">
              <div class="flex items-center justify-between text-[10px]"><span class="font-semibold text-slate-600">{{ item.source }}</span><span class="text-slate-400">{{ item.count }}</span></div>
              <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-[#27628C]" :style="{ width: `${(item.count / sourceMax) * 100}%` }" /></div>
            </div>
            <p v-if="!subscriberSources.length" class="text-[10px] text-slate-400">No subscriber attribution yet.</p>
          </div>
          <div class="mt-4 border-t border-slate-100 pt-3">
            <p class="text-[9px] font-bold uppercase tracking-[0.08em] text-slate-400">Converted on</p>
            <div class="mt-2 flex flex-wrap gap-1.5">
              <span v-for="item in subscriberPages" :key="item.label" class="rounded-md bg-slate-50 px-2 py-1 text-[9px] font-semibold text-slate-500">{{ item.label }} · {{ item.count }}</span>
            </div>
          </div>
        </div>

        <div class="rounded-xl border border-slate-100 bg-white p-4">
          <div class="flex items-start justify-between gap-3">
            <div>
              <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-slate-400">Acquisition</p>
              <h2 class="mt-1 text-sm font-semibold text-slate-900">Programme applications</h2>
            </div>
            <span class="text-[9.5px] text-slate-400">{{ attributedApplications }} tagged</span>
          </div>
          <div class="mt-4 space-y-3">
            <div v-for="item in applicationSources" :key="item.source">
              <div class="flex items-center justify-between text-[10px]"><span class="font-semibold text-slate-600">{{ item.source }}</span><span class="text-slate-400">{{ item.count }}</span></div>
              <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-[#DE6129]" :style="{ width: `${(item.count / applicationMax) * 100}%` }" /></div>
            </div>
            <p v-if="!applicationSources.length" class="text-[10px] text-slate-400">No application attribution yet.</p>
          </div>
        </div>
      </section>

      <section class="rounded-xl border border-[#dbe7ee] bg-[#f5f9fb] p-4">
        <div class="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-[#27628C]">Campaign links</p>
            <h2 class="mt-1 text-sm font-semibold text-slate-900">Post these links from social</h2>
            <p class="mt-1 text-[9.5px] text-slate-500">UTM tags tell you which social channel produced a subscriber or programme application.</p>
          </div>
        </div>
        <div class="mt-3 grid gap-2 sm:grid-cols-2">
          <div v-for="link in campaignLinks" :key="link.label" class="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2.5">
            <div class="min-w-0 flex-1">
              <p class="text-[9.5px] font-semibold text-slate-700">{{ link.label }}</p>
              <p class="mt-0.5 truncate font-mono text-[8.5px] text-slate-400">{{ link.url }}</p>
            </div>
            <button type="button" class="btn btn-outline shrink-0" @click="copyCampaignLink(link.url)">{{ copiedLink === link.url ? 'Copied' : 'Copy' }}</button>
          </div>
        </div>
      </section>

      <section class="rounded-xl border border-slate-100 bg-white">
        <div class="flex flex-col gap-1 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-slate-400">Top publications</p>
            <h2 class="mt-1 text-sm font-semibold text-slate-900">What readers are opening</h2>
          </div>
          <span class="text-[9.5px] text-slate-400">Ranked by total reads</span>
        </div>
        <div v-if="topPublications.length" class="overflow-x-auto">
          <table class="admin-table stack-table w-full">
            <thead>
              <tr class="border-b border-slate-100 bg-slate-50/50">
                <th class="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">Publication</th>
                <th class="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">Reads</th>
                <th class="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">Likes</th>
                <th class="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">Comments</th>
                <th class="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">Engagement</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-50">
              <tr v-for="pub in topPublications" :key="pub._id" class="cursor-pointer hover:bg-slate-50/60" @click="openPublication(pub)">
                <td class="max-w-[28rem] px-4 py-3">
                  <p class="truncate text-[11px] font-semibold text-slate-800">{{ pub.title }}</p>
                  <p class="mt-0.5 text-[9px] text-slate-400">{{ shortDate(pub.publishedAt || pub.createdAt) }} · {{ pub.category || 'Journo' }}</p>
                </td>
                <td data-label="Reads" class="px-4 py-3 text-[11px] font-semibold text-slate-700">{{ formatNumber(pub.viewCount || 0) }}</td>
                <td data-label="Likes" class="px-4 py-3 text-[11px] text-slate-500">{{ formatNumber(pub.likesCount || 0) }}</td>
                <td data-label="Comments" class="px-4 py-3 text-[11px] text-slate-500">{{ formatNumber(pub.commentsCount || 0) }}</td>
                <td data-label="Engagement" class="px-4 py-3">
                  <span class="rounded-full bg-[#eef5f9] px-2 py-0.5 text-[9px] font-bold text-[#27628C]">{{ engagementFor(pub) }}%</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <AdminEmptyState v-else icon="lucide:bar-chart-3" title="No publication metrics yet" description="Publish your first Journo piece to start collecting reads, likes and comments." />
      </section>

      <section class="grid gap-4 lg:grid-cols-2">
        <div class="rounded-xl border border-slate-100 bg-white p-4">
          <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-slate-400">Recently published</p>
          <div class="mt-3 divide-y divide-slate-50">
            <button v-for="pub in recentPublications" :key="pub._id" type="button" class="flex w-full items-center justify-between gap-3 py-2.5 text-left" @click="openPublication(pub)">
              <span class="min-w-0">
                <span class="block truncate text-[10.5px] font-semibold text-slate-700">{{ pub.title }}</span>
                <span class="mt-0.5 block text-[9px] text-slate-400">{{ shortDate(pub.publishedAt || pub.createdAt) }}</span>
              </span>
              <span class="shrink-0 text-[9.5px] font-semibold text-[#27628C]">{{ formatNumber(pub.viewCount || 0) }} reads</span>
            </button>
          </div>
        </div>

        <div class="rounded-xl border border-slate-100 bg-white p-4">
          <p class="text-[9px] font-bold uppercase tracking-[0.1em] text-slate-400">Latest comments</p>
          <div class="mt-3 divide-y divide-slate-50">
            <div v-for="comment in comments.slice(0, 5)" :key="comment._id" class="py-2.5">
              <p class="line-clamp-2 text-[10.5px] leading-5 text-slate-600">{{ comment.content }}</p>
              <p class="mt-1 text-[9px] text-slate-400">{{ comment.userName || 'Reader' }} · {{ shortDate(comment.createdAt) }}</p>
            </div>
            <p v-if="!comments.length" class="py-4 text-[10px] text-slate-400">No comments yet.</p>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>
