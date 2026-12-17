import { setupSidebar } from '../components/sidebar.js'
import { renderFolderstructureSidebar, setupFolderstructureSidebar } from '../components/folderstructure-sidebar.js'
import { renderPageShell, setupLogout } from '../components/page-shell.js'
import { fetchNote } from '../services/notes.js'
import { openNoteCollaboration } from '../services/collaborationService.js'
import { fetchStorageNodes } from '../services/storage-nodes.js'

export function renderNotes({ isLoggedIn = false } = {}) {
  return renderPageShell({
    isLoggedIn,
    content: `
      <section class="notes-page" aria-labelledby="notes-campaign-title">
        <header class="notes-header">
          <h1 id="notes-campaign-title">Select a note</h1>
        </header>

        <div class="folderstructure-workspace">
          ${renderFolderstructureSidebar()}

          <section class="notes-editor" aria-label="Note content">
            <textarea class="notes-textarea" aria-label="Note content" placeholder="Select a note from the sidebar to edit it." disabled></textarea>
            <p class="notes-connection-status" role="status" aria-live="polite">Select a note to connect.</p>
          </section>
        </div>
      </section>
    `,
  })
}

export function setupNotes(app) {
  setupSidebar(app.querySelector('.sidebar'), {
    onLogout: setupLogout(() => {
      window.location.href = '/'
    }),
  })

  const folderstructureSidebar = app.querySelector('.folderstructure-sidebar')
  const campaignId = new URLSearchParams(window.location.search).get('campaignId')
  const noteTitle = app.querySelector('#notes-campaign-title')
  const noteContent = app.querySelector('.notes-textarea')
  const connectionStatus = app.querySelector('.notes-connection-status')
  let noteRequestId = 0
  let activeCollaboration = null

  const folderstructureSetup = setupFolderstructureSidebar(folderstructureSidebar, {
    campaignId,
    onSelectNote: async (storageNode) => {
      const requestId = ++noteRequestId
      activeCollaboration?.close()
      activeCollaboration = null
      noteTitle.textContent = storageNode.name
      noteContent.value = ''
      noteContent.disabled = true
      connectionStatus.textContent = 'Loading note...'

      try {
        const note = await fetchNote(storageNode.id)
        if (requestId !== noteRequestId) {
          return
        }

        noteContent.value = note.content ?? ''
        if (note.content) {
          noteContent.disabled = true
          connectionStatus.textContent =
            'Collaboration prototype currently supports empty notes only.'
          return
        }

        activeCollaboration = openNoteCollaboration(
          note.id,
          noteContent,
          (status) => {
            if (requestId === noteRequestId) {
              connectionStatus.textContent = status
            }
          },
        )
        connectionStatus.textContent = 'Connecting...'
      } catch (error) {
        if (requestId !== noteRequestId) {
          return
        }

        noteContent.value = ''
        connectionStatus.textContent = error.message || 'Could not load this note.'
      }
    },
  })

  fetchStorageNodes(campaignId)
    .then((storageNodes) => {
      if (!Array.isArray(storageNodes)) {
        throw new Error('Storage nodes response was not a list.')
      }

      folderstructureSetup.setStorageNodes(storageNodes
        .slice()
        .sort(compareStorageNodes)
      )
    })
    .catch((error) => {
      folderstructureSetup.setError(error)
    })
}

function compareStorageNodes(left, right) {
  return Number(left?.sortOrder ?? 0) - Number(right?.sortOrder ?? 0)
    || Number(left?.id ?? 0) - Number(right?.id ?? 0)
}
