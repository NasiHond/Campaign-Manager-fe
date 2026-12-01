import { renderSidebar } from './sidebar.js'

export function renderPageShell({ isLoggedIn = false, content, beforeContent = '' } = {}) {
  return `
    <main class="page-shell">
      ${renderSidebar({ isLoggedIn })}
      ${beforeContent}
      ${content}
    </main>
  `
}

export function setupLogout(onLogout = () => {}) {
  return () => {
    window.localStorage.removeItem('campaign-manager-access-token')
    window.localStorage.removeItem('campaign-manager-user')
    window.localStorage.removeItem('campaign-manager-authenticated')
    onLogout()
  }
}
