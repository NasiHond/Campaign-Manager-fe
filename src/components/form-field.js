function renderAttributes(attributes = {}) {
  return Object.entries(attributes)
    .filter(([, value]) => value !== undefined && value !== null && value !== false)
    .map(([name, value]) => value === true ? name : `${name}="${escapeHtml(value)}"`)
    .join(' ')
}

export function renderField({
  label,
  name,
  type = 'text',
  control = 'input',
  className = '',
  visuallyHidden = false,
  options = [],
  ...attributes
} = {}) {
  const fieldClass = ['field', className].filter(Boolean).join(' ')
  const labelClass = visuallyHidden ? 'visually-hidden' : ''
  const controlAttributes = renderAttributes({
    ...(control === 'input' ? { type } : {}),
    name,
    ...attributes,
  })
  const controlMarkup = control === 'textarea'
    ? `<textarea ${controlAttributes}></textarea>`
    : control === 'select'
      ? `<select ${controlAttributes}>${options.map(({ value, text = value }) => (
        `<option value="${escapeHtml(value)}">${escapeHtml(text)}</option>`
      )).join('')}</select>`
      : `<input ${controlAttributes} />`

  return `
    <label class="${fieldClass}">
      <span class="${labelClass}">${escapeHtml(label)}</span>
      ${controlMarkup}
    </label>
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
