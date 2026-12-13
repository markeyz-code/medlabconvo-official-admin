import { GATEWAY_ENDPOINT } from '../axios.config'

export const liveStudio_api = {
  $_create_room: (payload: { title: string; hostName: string }) => GATEWAY_ENDPOINT.post('/live-studio/rooms', payload),
  $_get_room: (roomId: string) => GATEWAY_ENDPOINT.get(`/live-studio/rooms/${roomId}`),
  $_notify_subscribers: (roomId: string) => GATEWAY_ENDPOINT.post(`/live-studio/rooms/${roomId}/notify`),
  $_get_host_token: (payload: { name: string; roomName: string }) => GATEWAY_ENDPOINT.post('/live-studio/livekit/host-token', payload),
}
