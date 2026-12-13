import { GATEWAY_ENDPOINT } from '../axios.config'

export type StudioType = 'note' | 'chat' | 'live' | 'recording'
export type StudioStatus = 'draft' | 'published' | 'scheduled' | 'live' | 'ended'

export type StudioItem = {
  _id?: string
  type: StudioType
  title: string
  slug?: string
  body?: string
  coverImage?: string
  mediaUrl?: string
  streamUrl?: string
  status?: StudioStatus
  publishedAt?: string
  scheduledAt?: string
  duration?: number
  participants?: string[]
  tags?: string[]
  authorName?: string
  createdAt?: string
}

export const studio_api = {
  $_get_items: () => GATEWAY_ENDPOINT.get('/studio/admin'),
  $_get_item: (id: string) => GATEWAY_ENDPOINT.get(`/studio/admin/${id}`),
  $_create_item: (payload: StudioItem) => GATEWAY_ENDPOINT.post('/studio', payload),
  $_update_item: (id: string, payload: Partial<StudioItem>) => GATEWAY_ENDPOINT.patch(`/studio/${id}`, payload),
  $_delete_item: (id: string) => GATEWAY_ENDPOINT.delete(`/studio/${id}`),
  $_get_public: () => GATEWAY_ENDPOINT.get('/studio/public'),
  $_get_public_by_slug: (slug: string) => GATEWAY_ENDPOINT.get(`/studio/public/${slug}`),
}
