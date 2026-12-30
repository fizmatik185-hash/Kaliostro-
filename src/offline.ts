const statusText = {
  unsupported: 'Автономный запуск недоступен в этом браузере.',
  pending: 'Подготавливаем игру для запуска без сети…',
  ready: 'Игра готова к запуску без сети.',
  update: 'Обновление скачано. Закройте все вкладки игры и откройте её снова.',
  failed: 'Не удалось сохранить игру для запуска без сети. Проверьте соединение и свободное место.',
}
type Status = keyof typeof statusText
const supported = import.meta.env.PROD && 'serviceWorker' in navigator
let status: Status = supported ? 'pending' : 'unsupported'
let registration: ServiceWorkerRegistration | undefined
export const offlineStatus = () => ({ message: statusText[status], status })
function inform(next: Status) {
  status = next
  const label = document.getElementById('offline-status')
  if (label) {
    label.textContent = statusText[status]
    label.dataset.state = status
  }
  const retry = document.getElementById('offline-retry')
  if (retry) retry.hidden = status !== 'failed'
}
function observe() {
  const worker = registration?.installing
  if (!worker) return
  const update = () => {
    switch (worker.state) {
      case 'activating':
      case 'activated':
        inform('ready')
        return
      case 'installed':
        if (navigator.serviceWorker.controller) inform('update')
        return
      case 'redundant':
        inform(registration?.active ? 'ready' : 'failed')
        return
    }
  }
  worker.addEventListener('statechange', update)
  update()
}
export async function prepareOffline() {
  if (!supported) return
  try {
    inform(navigator.serviceWorker.controller ? 'ready' : 'pending')
    if (registration) registration.removeEventListener('updatefound', observe)
    registration = await navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js', {
      updateViaCache: 'none',
    })
    registration.addEventListener('updatefound', observe)
    if (registration.waiting && navigator.serviceWorker.controller) inform('update')
    else if (registration.active) inform('ready')
    observe()
  } catch {
    inform(navigator.serviceWorker.controller ? 'ready' : 'failed')
  }
}
export function initOffline() {
  if (!supported) return
  navigator.serviceWorker.addEventListener('controllerchange', () => inform('ready'))
  window.addEventListener('online', () => {
    if (status === 'failed') void prepareOffline()
  })
  if (document.readyState === 'complete') void prepareOffline()
  else window.addEventListener('load', () => void prepareOffline(), { once: true })
}
