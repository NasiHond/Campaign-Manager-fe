import { renderBrandMark } from '../components/brand-mark.js'
import { renderField } from '../components/form-field.js'
import { renderLoginModal, setupLoginModal } from '../components/login-modal.js'
import { renderPageShell, setupLogout } from '../components/page-shell.js'
import { setupSidebar } from '../components/sidebar.js'
import { registerUser, storeAccessToken } from '../services/auth.js'

export function renderRegister({ isLoggedIn = false } = {}) {
  return renderPageShell({
    isLoggedIn,
    beforeContent: isLoggedIn ? '' : renderLoginModal(),
    content: `
      <section class="signup" aria-labelledby="page-title">
        ${renderBrandMark()}
        <form class="signup-form" id="signup-form">
          ${renderField({ label: 'Email', name: 'email', visuallyHidden: true, autocomplete: 'email', placeholder: 'Email', required: true })}
          ${renderField({ label: 'Username', name: 'username', visuallyHidden: true, autocomplete: 'username', placeholder: 'Username', required: true })}
          ${renderField({ label: 'Password', name: 'password', type: 'password', visuallyHidden: true, autocomplete: 'new-password', placeholder: 'Password', minlength: 8, required: true })}
          ${renderField({ label: 'Confirm password', name: 'passwordConfirmation', type: 'password', visuallyHidden: true, autocomplete: 'new-password', placeholder: 'Confirm password', minlength: 8, required: true })}
          <button type="submit">Create account</button>
          <p class="form-message" id="form-message" role="status" aria-live="polite"></p>
        </form>
      </section>
    `,
  })
}

export function setupRegister(app) {
  const sidebar = app.querySelector('.sidebar')

  setupSidebar(sidebar, {
    onLogout: setupLogout(() => {
      window.location.href = '/'
    }),
  })

  if (sidebar.querySelector('[data-action="login"]')) {
    setupLoginModal(app)
  }

  const form = app.querySelector('#signup-form')
  const message = app.querySelector('#form-message')

  form.addEventListener('submit', async (event) => {
    event.preventDefault()

    const data = new FormData(form)
    const password = data.get('password')
    const confirmation = data.get('passwordConfirmation')

    if (password !== confirmation) {
      message.textContent = 'Passwords do not match.'
      message.classList.add('is-error')
      return
    }

    message.textContent = 'Creating account...'
    message.classList.remove('is-error')

    try {
      const response = await registerUser({
        username: data.get('username'),
        email: data.get('email'),
        password,
      })
      storeAccessToken(response)
      window.location.href = '/'
    } catch (error) {
      message.textContent = error.message
      message.classList.add('is-error')
    }
  })
}
