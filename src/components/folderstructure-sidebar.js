import {
  isStorageFolder,
  renderStorageNode,
  renderStorageNodeEditor,
} from './storage-node.js'
import {
  createStorageNode,
  deleteStorageNode,
  updateStorageNode,
  updateStorageNodeSortOrder,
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

export function setupFolderstructureSidebar(sidebar, { campaignId, onSelectNote } = {}) {
  const toggle = sidebar.querySelector('.folderstructure-sidebar-toggle')
  const navigation = sidebar.querySelector('.folderstructure-navigation')
  const contextMenu = sidebar.querySelector('.folderstructure-context-menu')
  let contextStorageNode = null
  let draftId = 0
  let pendingDrag = null
  let activeDrag = null
  let suppressFolderClickUntil = 0
  let currentStorageNodes = []
  let activeStorageNodeId = null
  const expandedNodeIds = new Set()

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

  navigation.addEventListener('click', (event) => {
    const nodeElement = event.target.closest('.storage-node[data-storage-node-id]')
    if (!nodeElement || !navigation.contains(nodeElement)) {
      return
    }

    if (Date.now() < suppressFolderClickUntil) {
      event.preventDefault()
      return
    }

    const id = nodeElement.dataset.storageNodeId
    const storageNode = findStorageNode(id)
    if (!storageNode) {
      return
    }

    if (isStorageFolder(storageNode)) {
      setFolderExpanded(id, !expandedNodeIds.has(id))
      nodeElement.focus()
      return
    }

    activeStorageNodeId = String(id)
    renderStorageNodes()
    onSelectNote?.(storageNode)
  })

  navigation.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.target.closest('.storage-node-editor')) {
      return
    }

    const nodeElement = event.target.closest('.storage-node[data-storage-node-id]')
    if (!nodeElement || !navigation.contains(nodeElement)) {
      return
    }

    pendingDrag = {
      id: nodeElement.dataset.storageNodeId,
      nodeElement,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
    }
  })

  document.addEventListener('pointermove', (event) => {
    if (!pendingDrag || event.pointerId !== pendingDrag.pointerId) {
      return
    }

    if (!activeDrag) {
      const distance = Math.hypot(event.clientX - pendingDrag.startX, event.clientY - pendingDrag.startY)
      if (distance < 6) {
        return
      }
      beginDrag(pendingDrag, event)
    }

    if (activeDrag) {
      event.preventDefault()
      moveDrag(event)
    }
  })

  document.addEventListener('pointerup', (event) => {
    if (!pendingDrag || event.pointerId !== pendingDrag.pointerId) {
      return
    }

    if (activeDrag) {
      const action = getDropAction(event.clientX, event.clientY, findStorageNode(activeDrag.id))
      suppressFolderClickUntil = Date.now() + 350
      finishDrag()
      if (action) {
        void moveStorageNode(findStorageNode(pendingDrag.id), action.parentNodeId, action.sortOrder)
      }
    }

    pendingDrag = null
  })

  document.addEventListener('pointercancel', () => {
    if (activeDrag) {
      finishDrag()
    }
    pendingDrag = null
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
      renderStorageNodes()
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
      'create-file-inside': { isFolder: false, position: 'inside' },
      'create-folder-inside': { isFolder: true, position: 'inside' },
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
    const depth = storageNode ? getStorageNodeDepth(storageNode) + (position === 'inside' ? 1 : 0) : 0
    draftElement.innerHTML = renderStorageNodeEditor({ storageNode: draft, isFolder, depth })
    const editor = draftElement.firstElementChild
    const input = editor.querySelector('.storage-node-editor-input')
    const referenceElement = storageNode ? findNodeElement(storageNode.id) : null

    if (referenceElement && position === 'inside') {
      const children = referenceElement.closest('.storage-node-item').querySelector('.storage-node-children')
      children.append(editor)
      setFolderExpanded(storageNode.id, true)
    } else if (referenceElement && (position === 'above' || position === 'below')) {
      const referenceItem = referenceElement.closest('.storage-node-item')
      if (position === 'above') {
        referenceItem.parentNode.insertBefore(editor, referenceItem)
      } else {
        referenceItem.parentNode.insertBefore(editor, referenceItem.nextSibling)
      }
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
          parentNodeId: position === 'inside'
            ? storageNode.id
            : getParentNodeId(storageNode),
          name,
          isFolder,
        })
        currentStorageNodes.push(createdNode)
        if (position === 'inside') {
          expandedNodeIds.add(String(storageNode.id))
        }
        renderStorageNodes()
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
    const nodeElement = findNodeElement(storageNode.id)
    if (!nodeElement) {
      return
    }

    const editorElement = document.createElement('div')
    editorElement.innerHTML = renderStorageNodeEditor({
      storageNode,
      isFolder: isStorageFolder(storageNode),
      depth: getStorageNodeDepth(storageNode),
    })
    const editor = editorElement.firstElementChild
    const input = editor.querySelector('.storage-node-editor-input')
    nodeElement.replaceWith(editor)
    input.focus()
    input.select()

    const cancel = () => renderStorageNodes()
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
        renderStorageNodes()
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

  function getStorageNodeDepth(storageNode) {
    let depth = 0
    let parentNodeId = getParentNodeId(storageNode)
    const visited = new Set([String(storageNode.id)])
    const nodesById = new Map(currentStorageNodes.map((node) => [String(node.id), node]))

    while (parentNodeId !== null && !visited.has(String(parentNodeId))) {
      visited.add(String(parentNodeId))
      depth += 1
      parentNodeId = getParentNodeId(nodesById.get(String(parentNodeId)))
    }

    return depth
  }

  function findNodeElement(id) {
    return Array.from(navigation.querySelectorAll('[data-storage-node-id]'))
      .find((element) => element.dataset.storageNodeId === String(id)) || null
  }

  function beginDrag(drag, event) {
    const bounds = drag.nodeElement.getBoundingClientRect()
    const preview = drag.nodeElement.cloneNode(true)
    preview.classList.remove('is-dragging')
    preview.classList.add('storage-node-drag-preview')
    preview.style.width = `${bounds.width}px`
    preview.style.left = `${event.clientX}px`
    preview.style.top = `${event.clientY}px`
    document.body.append(preview)

    drag.nodeElement.classList.add('is-dragging')
    activeDrag = {
      id: drag.id,
      nodeElement: drag.nodeElement,
      preview,
      lastX: event.clientX,
      lastY: event.clientY,
      lastTime: performance.now(),
    }
    pendingDrag.nodeElement.setPointerCapture?.(event.pointerId)
    moveDrag(event)
  }

  function moveDrag(event) {
    const now = performance.now()
    const elapsed = Math.max(1, now - activeDrag.lastTime)
    const velocityX = (event.clientX - activeDrag.lastX) / elapsed
    const angle = Math.max(-9, Math.min(9, velocityX * 50))
    activeDrag.preview.style.left = `${event.clientX}px`
    activeDrag.preview.style.top = `${event.clientY}px`
    activeDrag.preview.style.setProperty('--drag-rotation', `${angle}deg`)
    activeDrag.lastX = event.clientX
    activeDrag.lastY = event.clientY
    activeDrag.lastTime = now

    const action = getDropAction(event.clientX, event.clientY, findStorageNode(activeDrag.id))
    updateDropIndicator(action)
  }

  function getDropAction(x, y, sourceNode) {
    if (!sourceNode) {
      return null
    }

    const hoveredElement = document.elementFromPoint(x, y)
    const targetElement = hoveredElement?.closest('.storage-node[data-storage-node-id]')
    const targetNode = targetElement ? findStorageNode(targetElement.dataset.storageNodeId) : null

    if (targetNode && String(targetNode.id) === String(sourceNode.id)) {
      return null
    }

    if (targetNode && String(targetNode.id) !== String(sourceNode.id)) {
      const bounds = targetElement.getBoundingClientRect()
      const relativeY = (y - bounds.top) / bounds.height
      if (isStorageFolder(targetNode) && relativeY >= 0.25 && relativeY <= 0.75) {
        if (String(sourceNode.id) === String(targetNode.id) || isDescendantOf(targetNode, sourceNode)) {
          return null
        }
        return {
          parentNodeId: targetNode.id,
          sortOrder: getSiblings(targetNode.id, sourceNode.id).length,
          type: 'inside',
          targetId: targetNode.id,
        }
      }

      return getRelativeDropAction(
        sourceNode,
        targetNode,
        relativeY >= 0.5,
      )
    }

    const childrenElement = hoveredElement?.closest('.storage-node-children')
    const ownerElement = childrenElement?.closest('.storage-node-item')
      ?.querySelector(':scope > .storage-node[data-storage-node-id]')
    const ownerNode = ownerElement ? findStorageNode(ownerElement.dataset.storageNodeId) : null
    if (ownerNode && isStorageFolder(ownerNode) && !isDescendantOf(ownerNode, sourceNode)) {
      return {
        parentNodeId: ownerNode.id,
        sortOrder: getSiblings(ownerNode.id, sourceNode.id).length,
        type: 'inside',
        targetId: ownerNode.id,
      }
    }

    if (sidebar.contains(hoveredElement)) {
      return getRootDropAction(sourceNode, y)
    }

    return null
  }

  function getRelativeDropAction(sourceNode, targetNode, insertAfter) {
    const parentNodeId = getParentNodeId(targetNode)
    const siblings = getSiblings(parentNodeId, sourceNode.id)
    const targetIndex = siblings.findIndex((node) => String(node.id) === String(targetNode.id))
    if (targetIndex < 0) {
      return null
    }

    return {
      parentNodeId,
      sortOrder: targetIndex + Number(insertAfter),
      type: insertAfter ? 'after' : 'before',
      targetId: targetNode.id,
    }
  }

  function getRootDropAction(sourceNode, y) {
    const rootSiblings = getSiblings(null, sourceNode.id)
    const rootItems = Array.from(navigation.children)
      .filter((element) => element.classList.contains('storage-node-item'))
    let sortOrder = 0
    rootItems.forEach((item) => {
      const nodeElement = item.querySelector(':scope > .storage-node[data-storage-node-id]')
      if (!nodeElement || nodeElement.dataset.storageNodeId === String(sourceNode.id)) {
        return
      }
      const bounds = nodeElement.getBoundingClientRect()
      if (y >= bounds.top + bounds.height / 2) {
        sortOrder += 1
      }
    })

    return {
      parentNodeId: null,
      sortOrder: Math.min(sortOrder, rootSiblings.length),
      type: 'root',
      targetId: null,
    }
  }

  function getSiblings(parentNodeId, excludedId) {
    return currentStorageNodes.filter((node) => (
      String(getParentNodeId(node) ?? '') === String(parentNodeId ?? '')
      && String(node.id) !== String(excludedId)
    )).sort(compareStorageNodes)
  }

  function isDescendantOf(node, possibleAncestor) {
    let parentNodeId = getParentNodeId(node)
    const visited = new Set()
    while (parentNodeId !== null && !visited.has(String(parentNodeId))) {
      if (String(parentNodeId) === String(possibleAncestor.id)) {
        return true
      }
      visited.add(String(parentNodeId))
      parentNodeId = getParentNodeId(findStorageNode(parentNodeId))
    }
    return false
  }

  function updateDropIndicator(action) {
    navigation.querySelectorAll('.storage-node-drop-before, .storage-node-drop-after, .storage-node-drop-into')
      .forEach((element) => element.classList.remove(
        'storage-node-drop-before',
        'storage-node-drop-after',
        'storage-node-drop-into',
      ))
    sidebar.classList.remove('is-root-drop-target')

    if (!action) {
      return
    }

    const targetElement = action.targetId ? findNodeElement(action.targetId) : null
    if (action.type === 'inside') {
      targetElement?.classList.add('storage-node-drop-into')
    } else if (targetElement) {
      targetElement.classList.add(action.type === 'after'
        ? 'storage-node-drop-after'
        : 'storage-node-drop-before')
    } else if (action.type === 'root') {
      sidebar.classList.add('is-root-drop-target')
    }
  }

  function finishDrag() {
    const preview = activeDrag.preview
    activeDrag.nodeElement.classList.remove('is-dragging')
    const rotation = Number.parseFloat(preview.style.getPropertyValue('--drag-rotation')) || 0
    preview.style.setProperty('--drag-release-rotation', `${rotation * 1.8}deg`)
    preview.classList.add('is-releasing')
    window.setTimeout(() => preview.remove(), 180)
    activeDrag = null
    sidebar.classList.remove('is-root-drop-target')
    updateDropIndicator(null)
  }

  async function moveStorageNode(sourceNode, parentNodeId, sortOrder) {
    const previousNodes = currentStorageNodes.slice()
    const previousParentNodeId = getParentNodeId(sourceNode)
    const previousIndex = getSiblings(previousParentNodeId).findIndex(
      (node) => String(node.id) === String(sourceNode.id),
    )
    const destinationSiblings = getSiblings(parentNodeId, sourceNode.id)
    const newIndex = Math.max(0, Math.min(sortOrder, destinationSiblings.length))
    if (String(previousParentNodeId ?? '') === String(parentNodeId ?? '') && previousIndex === newIndex) {
      return
    }

    currentStorageNodes = currentStorageNodes.filter(
      (node) => String(node.id) !== String(sourceNode.id),
    )
    const movingNode = {
      ...sourceNode,
      parentNode: parentNodeId === null ? null : findStorageNode(parentNodeId),
      parentNodeId,
    }
    if (parentNodeId !== null) {
      expandedNodeIds.add(String(parentNodeId))
    }
    let insertionIndex
    if (destinationSiblings[newIndex]) {
      insertionIndex = currentStorageNodes.findIndex(
        (node) => String(node.id) === String(destinationSiblings[newIndex].id),
      )
    } else {
      const lastSibling = destinationSiblings[destinationSiblings.length - 1]
      insertionIndex = lastSibling
        ? currentStorageNodes.findIndex((node) => String(node.id) === String(lastSibling.id)) + 1
        : currentStorageNodes.length
    }
    currentStorageNodes.splice(insertionIndex, 0, movingNode)
    renderStorageNodes()

    try {
      const updatedNode = await updateStorageNodeSortOrder({
        id: sourceNode.id,
        parentNodeId,
        sortOrder: newIndex,
      })
      if (!updatedNode) {
        throw new Error('The server could not update the storage node order.')
      }

      currentStorageNodes = currentStorageNodes.map((node) => (
        String(node.id) === String(updatedNode.id)
          ? {
              ...node,
              ...updatedNode,
              parentNode: parentNodeId === null ? null : findStorageNode(parentNodeId),
              parentNodeId,
            }
          : node
      )).sort(compareStorageNodes)
      renderStorageNodes()
    } catch (error) {
      currentStorageNodes = previousNodes
      renderStorageNodes()
      showNavigationError(error)
    }
  }

  function showNavigationError(error) {
    navigation.querySelector('.folderstructure-message.is-error')?.remove()
    const message = document.createElement('p')
    message.className = 'folderstructure-message is-error'
    message.textContent = error.message
    navigation.append(message)
  }

  function setFolderExpanded(id, isExpanded) {
    const nodeElement = findNodeElement(id)
    const children = nodeElement?.closest('.storage-node-item')?.querySelector('.storage-node-children')
    if (!nodeElement || !children) {
      return
    }

    const key = String(id)
    if (isExpanded) {
      expandedNodeIds.add(key)
      children.hidden = false
    } else {
      expandedNodeIds.delete(key)
    }

    nodeElement.setAttribute('aria-expanded', String(isExpanded))
    nodeElement.querySelector('.storage-node-arrow')?.classList.toggle('is-expanded', isExpanded)

    children.style.maxHeight = `${children.getBoundingClientRect().height}px`
    children.offsetHeight
    requestAnimationFrame(() => {
      children.style.maxHeight = isExpanded ? `${children.scrollHeight}px` : '0px'
    })

    children.addEventListener('transitionend', (event) => {
      if (event.propertyName !== 'max-height' || expandedNodeIds.has(key) !== isExpanded) {
        return
      }

      if (isExpanded) {
        children.style.maxHeight = 'none'
      } else {
        children.hidden = true
        children.style.maxHeight = ''
      }
    }, { once: true })
  }

  function renderStorageNodes() {
    const nodesByParent = new Map()
    currentStorageNodes.forEach((node) => {
      const parentId = getParentNodeId(node)
      const key = parentId === null ? null : String(parentId)
      if (!nodesByParent.has(key)) {
        nodesByParent.set(key, [])
      }
      nodesByParent.get(key).push(node)
    })

    const renderedIds = new Set()
    const renderBranch = (nodes, depth) => nodes.map((node) => {
      const id = String(node.id)
      if (renderedIds.has(id)) {
        return ''
      }
      renderedIds.add(id)

      const isFolder = isStorageFolder(node)
      const children = nodesByParent.get(id) || []
      const nodeMarkup = renderStorageNode({
        storageNode: node,
        isActive: activeStorageNodeId === id,
        depth,
        isExpanded: expandedNodeIds.has(id),
      })
      const childrenMarkup = isFolder
        ? `<div class="storage-node-children" id="storage-node-children-${escapeHtml(node.id)}" role="group" style="--storage-node-branch-depth: ${depth};${expandedNodeIds.has(id) ? ' max-height: none' : ''}"${expandedNodeIds.has(id) ? '' : ' hidden'}>${renderBranch(children, depth + 1)}</div>`
        : ''

      return `<div class="storage-node-item">${nodeMarkup}${childrenMarkup}</div>`
    }).join('')

    const rootNodes = nodesByParent.get(null) || []
    const rootMarkup = renderBranch(rootNodes, 0)
    const orphanNodes = currentStorageNodes.filter((node) => !renderedIds.has(String(node.id)))
    navigation.innerHTML = rootMarkup + renderBranch(orphanNodes, 0)
  }

  async function removeNode(storageNode) {
    try {
      await deleteStorageNode(storageNode.id)
      const deletedIds = new Set([String(storageNode.id)])
      let foundChild = true

      while (foundChild) {
        foundChild = false
        currentStorageNodes.forEach((node) => {
          const parentNodeId = getParentNodeId(node)
          if (parentNodeId !== null && deletedIds.has(String(parentNodeId))) {
            deletedIds.add(String(node.id))
            foundChild = true
          }
        })
      }

      currentStorageNodes = currentStorageNodes.filter((node) => !deletedIds.has(String(node.id)))
      deletedIds.forEach((id) => expandedNodeIds.delete(String(id)))
      renderStorageNodes()
    } catch (error) {
      navigation.innerHTML = `<p class="folderstructure-message is-error">${escapeHtml(error.message)}</p>`
    }
  }

}

function getParentNodeId(storageNode) {
  const parentNode = storageNode?.parentNode
  const parentNodeId = parentNode && typeof parentNode === 'object'
    ? parentNode.id
    : parentNode

  return parentNodeId ?? storageNode?.parentNodeId ?? null
}

function compareStorageNodes(left, right) {
  const leftSortOrder = Number(left?.sortOrder ?? 0)
  const rightSortOrder = Number(right?.sortOrder ?? 0)

  return leftSortOrder - rightSortOrder || Number(left?.id ?? 0) - Number(right?.id ?? 0)
}

function openContextMenu(contextMenu, sidebar, event, storageNode) {
  contextMenu.innerHTML = storageNode
    ? renderStorageNodeContextMenu(storageNode)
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

function renderStorageNodeContextMenu(storageNode) {
  return `
    <button class="folderstructure-context-item" type="button" role="menuitem" data-context-action="rename">Rename</button>
    <button class="folderstructure-context-item" type="button" role="menuitem" data-context-action="delete">Delete</button>
    ${isStorageFolder(storageNode) ? renderCreateContextItem('inside') : ''}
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
