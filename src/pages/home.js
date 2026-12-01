import { renderLoginModal, setupLoginModal } from '../components/login-modal.js'
import { renderField } from '../components/form-field.js'
import { renderModal, setupModal } from '../components/modal.js'
import { renderPageShell, setupLogout } from '../components/page-shell.js'
import { setupSidebar } from '../components/sidebar.js'
import { createCampaign } from '../services/campaigns.js'

export function renderHome({ isLoggedIn = false } = {}) {
  return renderPageShell({
    isLoggedIn,
    beforeContent: isLoggedIn ? '' : renderLoginModal(),
    content: `
      <section class="signup" aria-labelledby="page-title">
        <h1 id="page-title">Campaign Manager</h1>
        ${isLoggedIn ? `
          <button class="new-campaign-button" type="button" data-action="create-campaign">
            New campaign
          </button>
          ${renderModal({
            id: 'campaign-modal',
            title: 'New campaign',
            titleId: 'campaign-modal-title',
            closeLabel: 'Close campaign form',
            content: `
              <form class="campaign-form" id="campaign-form">
                ${renderField({ label: 'Name', name: 'name', placeholder: 'Campaign name', required: true })}
                ${renderField({ label: 'Description', name: 'description', control: 'textarea', placeholder: 'Campaign description', required: true })}
                <button type="submit">Create campaign</button>
                <p class="form-message" id="campaign-message" role="status" aria-live="polite"></p>
              </form>
            `,
          })}
        ` : ''}
      </section>
    `,
  })
}

export function setupHome(app) {
  const sidebarSetup = setupSidebar(app.querySelector('.sidebar'), {
    onLogout: setupLogout(() => {
      window.location.href = '/'
    }),
  })

  if (app.querySelector('[data-action="login"]')) {
    setupLoginModal(app)
  }

  const campaignButton = app.querySelector('[data-action="create-campaign"]')
  if (!campaignButton) {
    return
  }

  const modal = app.querySelector('#campaign-modal')
  const form = modal.querySelector('#campaign-form')
  const message = modal.querySelector('#campaign-message')
  const campaignModal = setupModal(modal, {
    reset: () => {
      message.textContent = ''
      form.reset()
    },
  })

  campaignButton.addEventListener('click', () => {
    campaignModal.open()
    form.querySelector('input').focus()
  })

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    message.textContent = 'Creating campaign...'
    message.classList.remove('is-error')

    const data = new FormData(form)

    try {
      await createCampaign({
        name: data.get('name'),
        description: data.get('description'),
      })
      await sidebarSetup.loadCampaigns()
      campaignModal.close()
    } catch (error) {
      message.textContent = error.message
      message.classList.add('is-error')
    }
  })
}
