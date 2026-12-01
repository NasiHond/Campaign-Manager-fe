import { renderButton } from './button.js'
import { renderModal } from './modal.js'

export function renderConfirmModal() {
  return renderModal({
    className: 'campaign-modal confirm-modal',
    title: '',
    titleId: 'confirm-modal-title',
    closeLabel: 'Close confirmation',
    backdropAttributes: { 'data-confirm-modal': '' },
    content: `
      <p id="confirm-modal-message"></p>
      <div class="confirm-modal-actions">
        ${renderButton({ label: 'Cancel', attributes: { 'data-confirm-cancel': '' } })}
        ${renderButton({ label: 'Confirm', attributes: { 'data-confirm-submit': '' } })}
      </div>
    `,
  })
}

export function setupConfirmModal(modal, { onConfirm } = {}) {
  const title = modal.querySelector('#confirm-modal-title')
  const message = modal.querySelector('#confirm-modal-message')
  const closeButton = modal.querySelector('.modal-close')
  const cancelButton = modal.querySelector('[data-confirm-cancel]')
  const confirmButton = modal.querySelector('[data-confirm-submit]')
  let closeHandler
  let confirmHandler = onConfirm

  const close = ({ notify = true } = {}) => {
    modal.hidden = true
    if (notify) {
      closeHandler?.()
    }
    closeHandler = null
  }

  const open = ({ heading, text, confirmLabel = 'Confirm', onClose } = {}) => {
    title.textContent = heading || 'Confirm action'
    message.textContent = text || 'Are you sure you want to continue?'
    confirmButton.textContent = confirmLabel
    closeHandler = onClose
    modal.hidden = false
    confirmButton.focus()
  }

  closeButton.addEventListener('click', close)
  cancelButton.addEventListener('click', close)
  modal.addEventListener('click', (event) => {
    if (event.target === modal) {
      close()
    }
  })
  confirmButton.addEventListener('click', async () => {
    confirmButton.disabled = true
    try {
      await confirmHandler?.()
      close({ notify: false })
    } finally {
      confirmButton.disabled = false
    }
  })

  return {
    open,
    close,
    set onConfirm(handler) {
      confirmHandler = handler
    },
  }
}
