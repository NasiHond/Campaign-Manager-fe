import {
  isStorageFolder,
  renderStorageNode,
  renderStorageNodeEditor,
} from './storage-node.js'
import {
  createStorageNode,
  deleteStorageNode,
  updateStorageNode,
} from '../services/storage-nodes.js'

export function renderFolderstructureSidebar() {
  return `
    <aside class="folderstructure-sidebar" aria-label="Folder structure navigation">
      <button
        class="folderstructure-sidebar-toggle"
        type="button"
        aria-label="Collapse folder structure sidebar"
        aria-expanded="true"
        aria-controls="folderstructure-navigation"
      >
        <span aria-hidden="true">&lt;</span>
        <span class="folderstructure-sidebar-toggle-label">Notes</span>
      </button>
      <nav class="folderstructure-navigation" id="folderstructure-navigation" aria-label="Folder structure"></nav>
      <div class="folderstructure-context-menu" role="menu" hidden></div>
    </aside>
  `
}

export function setupFolderstructureSidebar(sidebar, { campaignId } = {}) {
  const toggle = sidebar.querySelector('.folderstructure-sidebar-toggle')
  const navigation = sidebar.querySelector('.folderstructure-navigation')
  const contextMenu = sidebar.querySelector('.folderstructure-context-menu')
  let contextStorageNode = null
  let draftId = 0
  let currentStorageNodes = []

  toggle.addEventListener('click', () => {
    const isCollapsed = sidebar.classList.toggle('is-collapsed')
    toggle.setAttribute('aria-expanded', String(!isCollapsed))
    toggle.setAttribute(
      'aria-label',
      isCollapsed ? 'Expand folder structure sidebar' : 'Collapse folder structure sidebar',
    )
  })

  sidebar.addEventListener('contextmenu', (event) => {
    if (event.target.closest('.folderstructure-context-menu')) {
      return
    }

    event.preventDefault()
    contextStorageNode = event.target.closest('.storage-node')?.dataset.storageNodeId
      ? findStorageNode(event.target.closest('.storage-node').dataset.storageNodeId)
      : null
    openContextMenu(contextMenu, sidebar, event, contextStorageNode)
  })

  contextMenu.addEventListener('click', (event) => {
    const action = event.target.closest('[data-context-action]')?.dataset.contextAction
    if (!action) {
      return
    }

    runFolderstructureAction(action, contextStorageNode)
    closeContextMenu(contextMenu)
  })

  document.addEventListener('click', (event) => {
    if (!event.target.closest('.folderstructure-context-menu')) {
      closeContextMenu(contextMenu)
    }
  })

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || contextMenu.hidden) {
      return
    }

    closeContextMenu(contextMenu)
  })

  return {
    setStorageNodes(storageNodes) {
      currentStorageNodes = storageNodes
      navigation.innerHTML = storageNodes
        .map((storageNode) => renderStorageNode({ storageNode }))
        .join('')
    },
    setError(error) {
      navigation.innerHTML = `<p class="folderstructure-message is-error">${escapeHtml(error.message)}</p>`
    },
  }

  function findStorageNode(id) {
    return currentStorageNodes.find((storageNode) => String(storageNode.id) === String(id)) || null
  }

  function runFolderstructureAction(action, storageNode) {
    const creation = {
      'create-file': { isFolder: false },
      'create-folder': { isFolder: true },
      'create-file-above': { isFolder: false, position: 'above' },
      'create-folder-above': { isFolder: true, position: 'above' },
      'create-file-below': { isFolder: false, position: 'below' },
      'create-folder-below': { isFolder: true, position: 'below' },
    }[action]

    if (creation) {
      startNodeCreation(creation.isFolder, storageNode, creation.position)
      return
    }

    if (action === 'rename' && storageNode) {
      startNodeRename(storageNode)
    } else if (action === 'delete' && storageNode) {
      removeNode(storageNode)
    }
  }

  function startNodeCreation(isFolder, storageNode, position) {
    const draft = {
      id: `draft-${draftId++}`,
      name: isFolder ? 'new folder' : 'new note',
    }
    const draftElement = document.createElement('div')
    draftElement.innerHTML = renderStorageNodeEditor({ storageNode: draft, isFolder })
    const editor = draftElement.firstElementChild
    const input = editor.querySelector('.storage-node-editor-input')
    const referenceElement = storageNode
      ? navigation.querySelector(`[data-storage-node-id="${storageNode.id}"]`)
      : null

    if (referenceElement && position === 'above') {
      navigation.insertBefore(editor, referenceElement)
    } else {
      navigation.append(editor)
    }

    input.focus()
    input.select()

    const cancel = () => editor.remove()
    const submit = async () => {
      const name = input.value.trim()
      if (!name) {
        input.focus()
        return
      }

      input.disabled = true
      try {
        const createdNode = await createStorageNode({
          campaignId,
          parentNodeId: storageNode?.parentNode?.id ?? null,
          name,
          isFolder,
        })
        currentStorageNodes.push(createdNode)
        editor.outerHTML = renderStorageNode({ storageNode: createdNode })
      } catch (error) {
        input.disabled = false
        input.setCustomValidity(error.message)
        input.reportValidity()
      }
    }

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        cancel()
      } else if (event.key === 'Enter') {
        event.preventDefault()
        submit()
      }
    })
  }

  function startNodeRename(storageNode) {
    const nodeElement = navigation.querySelector(`[data-storage-node-id="${storageNode.id}"]`)
    if (!nodeElement) {
      return
    }

    const editorElement = document.createElement('div')
    editorElement.innerHTML = renderStorageNodeEditor({
      storageNode,
      isFolder: isStorageFolder(storageNode),
    })
    const editor = editorElement.firstElementChild
    const input = editor.querySelector('.storage-node-editor-input')
    nodeElement.replaceWith(editor)
    input.focus()
    input.select()

    const cancel = () => editor.replaceWith(createStorageNodeElement(storageNode))
    const submit = async () => {
      const name = input.value.trim()
      if (!name) {
        input.focus()
        return
      }

      input.disabled = true
      try {
        const updatedNode = await updateStorageNode({
          id: storageNode.id,
          name,
          isFolder: isStorageFolder(storageNode),
          sortOrder: 0,
        })
        currentStorageNodes = currentStorageNodes.map((node) => (
          node.id === updatedNode.id ? updatedNode : node
        ))
        editor.replaceWith(createStorageNodeElement(updatedNode))
      } catch (error) {
        input.disabled = false
        input.setCustomValidity(error.message)
        input.reportValidity()
      }
    }

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        cancel()
      } else if (event.key === 'Enter') {
        event.preventDefault()
        submit()
      }
    })
  }

  function createStorageNodeElement(storageNode) {
    const element = document.createElement('template')
    element.innerHTML = renderStorageNode({ storageNode }).trim()
    return element.content.firstElementChild
  }

  async function removeNode(storageNode) {
    try {
      await deleteStorageNode(storageNode.id)
      const deletedIds = new Set([storageNode.id])
      let foundChild = true

      while (foundChild) {
        foundChild = false
        currentStorageNodes.forEach((node) => {
          if (node.parentNode?.id && deletedIds.has(node.parentNode.id)) {
            deletedIds.add(node.id)
            foundChild = true
          }
        })
      }

      currentStorageNodes = currentStorageNodes.filter((node) => !deletedIds.has(node.id))
      navigation.innerHTML = currentStorageNodes
        .map((node) => renderStorageNode({ storageNode: node }))
        .join('')
    } catch (error) {
      navigation.innerHTML = `<p class="folderstructure-message is-error">${escapeHtml(error.message)}</p>`
    }
  }

}

function openContextMenu(contextMenu, sidebar, event, storageNode) {
  contextMenu.innerHTML = storageNode
    ? renderStorageNodeContextMenu()
    : renderEmptyContextMenu()
  contextMenu.hidden = false

  const menuBounds = contextMenu.getBoundingClientRect()
  const sidebarBounds = sidebar.getBoundingClientRect()
  const sidebarCenter = sidebarBounds.right
  const left = sidebarCenter - menuBounds.width / 2
  const top = Math.min(event.clientY, window.innerHeight - menuBounds.height - 8)
  contextMenu.style.left = `${Math.max(8, Math.min(left, window.innerWidth - menuBounds.width - 8))}px`
  contextMenu.style.top = `${Math.max(8, top)}px`
}

function closeContextMenu(contextMenu) {
  contextMenu.hidden = true
}

function renderEmptyContextMenu() {
  return `
    <button class="folderstructure-context-item" type="button" role="menuitem" data-context-action="create-file">New file</button>
    <button class="folderstructure-context-item" type="button" role="menuitem" data-context-action="create-folder">New folder</button>
  `
}

function renderStorageNodeContextMenu() {
  return `
    <button class="folderstructure-context-item" type="button" role="menuitem" data-context-action="rename">Rename</button>
    <button class="folderstructure-context-item" type="button" role="menuitem" data-context-action="delete">Delete</button>
    ${renderCreateContextItem('above')}
    ${renderCreateContextItem('below')}
  `
}

function renderCreateContextItem(position) {
  return `
    <div class="folderstructure-context-submenu">
      <button class="folderstructure-context-item folderstructure-context-item-with-submenu" type="button" role="menuitem">
        Create ${position}<span aria-hidden="true">&gt;</span>
      </button>
      <div class="folderstructure-context-submenu-items" role="menu">
        <button class="folderstructure-context-item" type="button" role="menuitem" data-context-action="create-file-${position}">File</button>
        <button class="folderstructure-context-item" type="button" role="menuitem" data-context-action="create-folder-${position}">Folder</button>
      </div>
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
