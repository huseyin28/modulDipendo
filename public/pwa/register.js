// Service worker kaydı (PWA). Sadece HTTPS'te veya localhost'ta çalışır.
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js', { scope: '/' })
            .catch(err => console.warn('Service worker kaydedilemedi:', err))
    })
}
