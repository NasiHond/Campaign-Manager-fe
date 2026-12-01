export function renderButton({
  label = '',
  className = '',
  type = 'button',
  attributes = {},
  content,
} = {}) {
  const renderedAttributes = Object.entries(attributes)
    .filter(([, value]) => value !== undefined && value !== null && value !== false)
    .map(([name, value]) => value === true ? name : `${name}="${escapeHtml(value)}"`)
    .join(' ')
  const buttonContent = content ?? escapeHtml(label)

  return `
    <button class="${escapeHtml(className)}" type="${escapeHtml(type)}"${renderedAttributes ? ` ${renderedAttributes}` : ''}>
      ${buttonContent}
    </button>
  `
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}
