import api from './api'

export const supportsRoomPush = () =>
    window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export async function getRoomPushSubscription() {
    if (!supportsRoomPush()) return undefined
    const registration = await navigator.serviceWorker.getRegistration('/')
    return registration?.pushManager.getSubscription()
}

export async function enableRoomPush(publicKey: string) {
    // Request permission directly from the user's button click.
    if (await Notification.requestPermission() !== 'granted') {
        throw new Error('Allow notifications in your browser to receive workout room alerts.')
    }
    await navigator.serviceWorker.register('/room-notifications.js')
    const registration = await navigator.serviceWorker.ready
    const base64 = publicKey.replace(/-/g, '+').replace(/_/g, '/')
    const key = Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')), (char) => char.charCodeAt(0))
    const existing = await registration.pushManager.getSubscription()
    const subscription = existing ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
    try {
        await api.post('/rooms/push', { endpoint: subscription.endpoint, keys: subscription.toJSON().keys })
    } catch (error) {
        if (!existing) await subscription.unsubscribe()
        throw error
    }
}

export async function disableRoomPush() {
    const subscription = await getRoomPushSubscription()
    if (!subscription) return
    try {
        await api.delete('/rooms/push', { data: { endpoint: subscription.endpoint }, timeout: 3000 })
    } finally {
        await subscription.unsubscribe()
    }
}
