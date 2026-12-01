import { renderButton } from './button.js'

/**
 * @typedef {Object} StorageNodeResponse
 * @property {number} id
 * @property {Object|null} campaign
 * @property {StorageNodeResponse|null} parentNode
 * @property {string} name
 * @property {string} sortOrder
 * @property {boolean} folder
 * @property {boolean} isFolder
 */

export function isStorageFolder(storageNode) {
  return Boolean(storageNode?.isFolder ?? storageNode?.folder)
}

export function renderStorageNode({ storageNode, isActive = false } = {}) {
  if (!storageNode) {
    return ''
  }

  const isFolder = isStorageFolder(storageNode)
  const nodeType = isFolder ? 'folder' : 'file'

  return renderButton({
    className: `storage-node storage-node-${nodeType}${isActive ? ' is-active' : ''}`,
    content: `
      ${isFolder ? '<span class="storage-node-arrow" aria-hidden="true">&gt;</span>' : ''}
      <span class="storage-node-name">${escapeHtml(storageNode.name)}</span>
    `,
    attributes: {
      'data-storage-node-id': storageNode.id,
      'data-storage-node-folder': isFolder,
      'aria-label': `${isFolder ? 'Folder' : 'File'}: ${storageNode.name}`,
      'aria-pressed': isActive,
    },
  })
}

export function renderStorageNodeEditor({ storageNode, isFolder }) {
  return `
    <div class="storage-node storage-node-${isFolder ? 'folder' : 'file'} storage-node-editor" data-storage-node-draft-id="${storageNode.id}">
      ${isFolder ? '<span class="storage-node-arrow" aria-hidden="true">&gt;</span>' : ''}
      <input
        class="storage-node-editor-input"
        type="text"
        value="${escapeHtml(storageNode.name)}"
        aria-label="New ${isFolder ? 'folder' : 'file'} name"
      />
    </div>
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
