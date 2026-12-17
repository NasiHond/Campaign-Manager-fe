import * as Y from 'yjs'

const WEBSOCKET_BASE_URL = import.meta.env.DEV
  ? 'ws://localhost:8080'
  : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`

const LOCAL_EDIT = Symbol('local-edit')
const REMOTE_UPDATE = Symbol('remote-update')

export function openNoteCollaboration(noteId, textarea, onStatus = () => {}) {
  const document = new Y.Doc()
  const text = document.getText('content')
  const socket = new WebSocket(
    `${WEBSOCKET_BASE_URL}/ws/notes/${encodeURIComponent(noteId)}`,
  )
  const pendingUpdates = []

  socket.binaryType = 'arraybuffer'
  textarea.disabled = true

  function applyLocalEdit() {
    const currentText = text.toString()
    const nextText = textarea.value
    let prefixLength = 0

    while (
      prefixLength < currentText.length
      && prefixLength < nextText.length
      && currentText[prefixLength] === nextText[prefixLength]
    ) {
      prefixLength += 1
    }

    let suffixLength = 0
    while (
      suffixLength < currentText.length - prefixLength
      && suffixLength < nextText.length - prefixLength
      && currentText[currentText.length - 1 - suffixLength]
        === nextText[nextText.length - 1 - suffixLength]
    ) {
      suffixLength += 1
    }

    const deleteLength = currentText.length - prefixLength - suffixLength
    const insertedText = nextText.slice(prefixLength, nextText.length - suffixLength)
    if (deleteLength === 0 && insertedText.length === 0) {
      return
    }

    document.transact(() => {
      if (deleteLength > 0) {
        text.delete(prefixLength, deleteLength)
      }
      if (insertedText.length > 0) {
        text.insert(prefixLength, insertedText)
      }
    }, LOCAL_EDIT)
  }

  function sendUpdate(update, origin) {
    if (origin !== LOCAL_EDIT) {
      return
    }

    if (socket.readyState === WebSocket.OPEN) {
      socket.send(update)
    } else if (socket.readyState === WebSocket.CONNECTING) {
      pendingUpdates.push(update)
    }
  }

  function applyRemoteText(event) {
    if (event.transaction.origin !== REMOTE_UPDATE) {
      return
    }

    const oldValue = textarea.value
    const newValue = text.toString()
    if (oldValue === newValue) {
      return
    }

    const selectionStart = textarea.selectionStart
    const selectionEnd = textarea.selectionEnd
    textarea.value = newValue
    textarea.setSelectionRange(
      Math.min(selectionStart, newValue.length),
      Math.min(selectionEnd, newValue.length),
    )
  }

  function receiveMessage(event) {
    if (typeof event.data === 'string') {
      try {
        const message = JSON.parse(event.data)
        if (message.type === 'ERROR') {
          onStatus(message.message || 'The collaboration update failed.')
        }
      } catch {
        onStatus('Received an invalid collaboration control message.')
      }
      return
    }

    if (event.data instanceof ArrayBuffer) {
      Y.applyUpdate(document, new Uint8Array(event.data), REMOTE_UPDATE)
    } else {
      onStatus('Received an unsupported WebSocket message.')
    }
  }

  function handleOpen() {
    textarea.disabled = false
    onStatus('Connected. Changes sync live.')
    for (const update of pendingUpdates) {
      socket.send(update)
    }
    pendingUpdates.length = 0
  }

  function handleError() {
    onStatus('WebSocket connection error.')
  }

  function handleClose() {
    textarea.disabled = true
    onStatus('Disconnected. Changes are not syncing.')
  }

  textarea.addEventListener('input', applyLocalEdit)
  document.on('update', sendUpdate)
  text.observe(applyRemoteText)
  socket.addEventListener('open', handleOpen)
  socket.addEventListener('message', receiveMessage)
  socket.addEventListener('error', handleError)
  socket.addEventListener('close', handleClose)

  return {
    close() {
      textarea.removeEventListener('input', applyLocalEdit)
      document.off('update', sendUpdate)
      text.unobserve(applyRemoteText)
      socket.removeEventListener('open', handleOpen)
      socket.removeEventListener('message', receiveMessage)
      socket.removeEventListener('error', handleError)
      socket.removeEventListener('close', handleClose)
      socket.close()
      document.destroy()
    },
  }
}
