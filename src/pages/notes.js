import { setupSidebar } from '../components/sidebar.js'
import { renderFolderstructureSidebar, setupFolderstructureSidebar } from '../components/folderstructure-sidebar.js'
import { renderPageShell, setupLogout } from '../components/page-shell.js'
import { fetchStorageNodes } from '../services/storage-nodes.js'

export function renderNotes({ isLoggedIn = false } = {}) {
  return renderPageShell({
    isLoggedIn,
    content: `
      <section class="notes-page" aria-labelledby="notes-campaign-title">
        <header class="notes-header">
          <h1 id="notes-campaign-title">Campaign title</h1>
        </header>

        <div class="folderstructure-workspace">
          ${renderFolderstructureSidebar()}

          <section class="notes-editor" aria-label="General notes"></section>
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
  const folderstructureSetup = setupFolderstructureSidebar(folderstructureSidebar, { campaignId })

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
  const leftSortOrder = String(left?.sortOrder ?? '')
  const rightSortOrder = String(right?.sortOrder ?? '')

  if (leftSortOrder < rightSortOrder) {
    return -1
  }

  if (leftSortOrder > rightSortOrder) {
    return 1
  }

  return Number(left?.id ?? 0) - Number(right?.id ?? 0)
}
