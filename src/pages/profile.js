import { setupSidebar } from '../components/sidebar.js'
import { renderField } from '../components/form-field.js'
import { renderPageShell, setupLogout } from '../components/page-shell.js'
import { getStoredUser } from '../services/auth.js'

export function renderProfile({ isLoggedIn = false } = {}) {
  const user = getStoredUser()
  const profileImage = user?.username === '大神ミオ'
    ? '<img class="profile-image" src="https://yt3.googleusercontent.com/JV8VdQFA7eZk5H1cRxHyIdLKQ5wD6EBywjxLzrne2EpY9LSiVgtapvh0iQA6plVNxdIKNxK0NRU=s160-c-k-c0x00ffffff-no-rj" alt="Profile" />'
    : 'Profile image'

  return renderPageShell({
    isLoggedIn,
    content: `
      <section class="profile-page" aria-labelledby="profile-title">
        <h1 id="profile-title">Profile</h1>

        <div class="profile-image-placeholder" aria-label="Profile image placeholder">
          ${profileImage}
        </div>
        <button class="profile-image-button" type="button" disabled>
          Upload image
        </button>

        <div class="profile-fields">
          ${renderField({ label: 'Username', name: 'username', type: 'text', className: 'profile-field', id: 'profile-username', placeholder: 'Username', disabled: true })}
          ${renderField({ label: 'Email', name: 'email', type: 'email', className: 'profile-field', id: 'profile-email', placeholder: 'Email', disabled: true })}
        </div>
      </section>
    `,
  })
}

export function setupProfile(app) {
  const user = getStoredUser()
  app.querySelector('#profile-username').value = user?.username || ''
  app.querySelector('#profile-email').value = user?.email || ''

  setupSidebar(app.querySelector('.sidebar'), {
    onLogout: setupLogout(() => {
      window.location.href = '/'
    }),
  })
}
