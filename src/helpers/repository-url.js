'use strict'

module.exports = (page) => {
  if (page.origin && page.origin.private) return
  const pageUrl = githubRepository(page.origin && page.origin.webUrl) ||
    githubRepository(page.origin && page.origin.url) || githubRepository(page.editUrl)
  if (pageUrl) return pageUrl
  // Generated pages have no source origin of their own.
  if (page.origin) return
  const origins = page.componentVersion && page.componentVersion.origins
  for (const origin of Array.from(origins || [])) {
    if (!origin || origin.private) continue
    const url = githubRepository(origin.webUrl || origin.url)
    if (url) return url
  }
}

function githubRepository (value) {
  if (typeof value !== 'string') return
  const match = value.match(/^(?:https?:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([^/]+)\/([^/#?]+)/i)
  if (match) return 'https://github.com/' + match[1] + '/' + match[2].replace(/\.git$/, '')
}
