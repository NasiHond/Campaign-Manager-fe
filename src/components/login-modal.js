import { loginUser, storeAccessToken } from '../services/auth.js'
import { renderField } from './form-field.js'
import { renderModal } from './modal.js'

export function renderLoginModal() {
  const form = `
    <form class="login-form" id="login-form">
      ${renderField({
        label: 'Username',
        name: 'identifier',
        visuallyHidden: true,
        autocomplete: 'username',
        placeholder: 'Username',
        pattern: '[^@]+',
        title: 'Username must not contain @',
        required: true,
      })}
      ${renderField({
        label: 'Password',
        name: 'password',
        type: 'password',
        visuallyHidden: true,
        autocomplete: 'current-password',
        placeholder: 'Password',
        required: true,
      })}

      <button class="login-submit" type="submit">Login</button>
      <p class="login-links">
        <a href="/register">Create an account</a>
        <span aria-hidden="true"> | </span>
        <button class="forgot-password-link" type="button" disabled>Forgot Password?</button>
      </p>
      <p class="form-message" id="login-message" role="status" aria-live="polite"></p>
    </form>
  `

  return renderModal({
    id: 'login-modal',
    className: 'login-modal',
    title: 'Login',
    titleId: 'login-modal-title',
    closeLabel: 'Close login',
    content: form,
  })
}

export function setupLoginModal(app) {
  const modal = app.querySelector('#login-modal')
  const closeButton = modal.querySelector('.modal-close')
  const form = modal.querySelector('#login-form')
  const message = modal.querySelector('#login-message')

  const close = () => {
    modal.hidden = true
    message.textContent = ''
    form.reset()
  }

  const open = () => {
    modal.hidden = false
    form.querySelector('input').focus()
  }

  app.querySelector('[data-action="login"]').addEventListener('click', open)
  closeButton.addEventListener('click', close)
  modal.addEventListener('click', (event) => {
    if (event.target === modal) {
      close()
    }
  })

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    message.textContent = 'Logging in...'
    message.classList.remove('is-error')

    const data = new FormData(form)

    try {
      const response = await loginUser({
        identifier: data.get('identifier'),
        password: data.get('password'),
      })
      storeAccessToken(response)
      window.location.href = '/'
    } catch (error) {
      message.textContent = error.message
      message.classList.add('is-error')
    }
  })
}
