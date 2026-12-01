import { renderButton } from './button.js'

export function renderModal({
  id = '',
  className = 'campaign-modal',
  title,
  titleId,
  closeLabel = 'Close dialog',
  content = '',
  backdropAttributes = {},
  attributes = {},
} = {}) {
const backdropMarkup = Object.entries(backdropAttributes)
  .map(([name, value]) => value === '' ? name : `${name}="${escapeHtml(value)}"`)
  .join(' ')
const modalAttributes = Object.entries(attributes)
  .map(([name, value]) => `${name}="${escapeHtml(value)}"`)
  .join(' ')
  const idAttribute = id ? ` id="${escapeHtml(id)}"` : ''

  return `
    <div class="modal-backdrop"${idAttribute}${backdropMarkup ? ` ${backdropMarkup}` : ''} hidden>
      <section
        class="${escapeHtml(className)}"
        role="dialog"
        aria-modal="true"
        aria-labelledby="${escapeHtml(titleId)}"
        ${modalAttributes}
      >
        ${renderButton({
          className: 'modal-close',
          attributes: { 'aria-label': closeLabel },
          content: '×',
        })}
        <h2 id="${escapeHtml(titleId)}">${escapeHtml(title)}</h2>
        ${content}
      </section>
    </div>
  `
}

export function setupModal(modal, { onClose, reset } = {}) {
  const closeButton = modal.querySelector('.modal-close')
  const close = () => {
    modal.hidden = true
    reset?.()
    onClose?.()
  }

  closeButton?.addEventListener('click', close)
  modal.addEventListener('click', (event) => {
    if (event.target === modal) {
      close()
    }
  })

  return {
    open: () => {
      modal.hidden = false
    },
    close,
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}
