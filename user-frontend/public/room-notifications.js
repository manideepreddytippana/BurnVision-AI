self.addEventListener('push', (event) => {
    if (!event.data) return
    const notification = event.data.json()
    if (!Number.isInteger(notification.room_id) || notification.room_id < 1) return
    event.waitUntil(self.registration.showNotification(notification.title, {
        body: notification.body,
        icon: '/favicon.png',
        tag: `workout-room-${notification.room_id}`,
        data: { roomId: notification.room_id },
    }))
})

self.addEventListener('notificationclick', (event) => {
    event.notification.close()
    const path = `/rooms/${event.notification.data.roomId}`
    event.waitUntil((async () => {
        const existing = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
        const windowClient = existing.find((client) => new URL(client.url).origin === self.location.origin)
        if (windowClient) {
            const navigated = await windowClient.navigate(path)
            if (navigated) return navigated.focus()
        }
        return self.clients.openWindow(path)
    })())
})
