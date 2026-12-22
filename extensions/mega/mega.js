'use strict'

const { posix: path } = require('node:path')
const { configure } = require('@antora/assembler')

// Keep existing bookmarks intact. Only link targets present in both outputs.
const anchorPattern = /<(?:h[1-6]|table) id="([^"]+)"[^>]*>/g
// Match local links in opening tags, leaving escaped HTML examples intact.
const fragmentLinkPattern = /(<a(?=\s)(?:[^>"']|"[^"]*"|'[^']*')*?\shref="#)([^"]+)"/g

function slug (value) {
  return value.replace(/^_+/, '').replace(/_+/g, '-').replace(/^-+|-+$/g, '') || 'section'
}

// Assembler prefixes synthetic chapters with "_:" and scopes sections with
// ":::"; neither convention should leak into public heading links.
function publicAnchors (contents, ids) {
  const links = new Map()
  let chapter
  for (const [, original] of contents.matchAll(anchorPattern)) {
    const synthetic = original.startsWith('_:')
    const raw = synthetic ? original.slice(2) : original
    const scope = raw.indexOf(':::')
    let base
    if (scope !== -1) {
      const page = raw.slice(0, scope)
      const prefix = links.get(page)?.id || slug(page)
      base = prefix + ':' + slug(raw.slice(scope + 3))
    } else if (synthetic || !chapter) {
      base = slug(raw)
    } else {
      // The navigation chapter owns the page, regardless of its source module.
      base = chapter + ':' + slug(raw.slice(raw.lastIndexOf(':') + 1))
    }
    let id = base
    for (let n = 2; id !== original && ids.has(id); n++) id = base + '-' + n
    ids.add(id)
    links.set(original, { id })
    if (synthetic && scope === -1) chapter = id
  }
  return links
}

function linkAnchors (contents, links) {
  return contents.replace(anchorPattern, (heading, id) => {
    const link = links.get(id)
    if (!link) return heading
    const mode = link.url ? ' data-mode-href="' + link.url + '"' : ''
    const tag = heading.replace('id="' + id + '"', () => 'id="' + link.id + '"' + mode)
    if (link.id === id) return tag
    // A table alias is a sibling and cannot inherit the target via closest().
    const table = tag.startsWith('<table')
    const alias = '<span class="anchor-alias" id="' + id + '"' + (table ? mode : '') + '></span>'
    return table ? alias + tag : tag + alias
  }).replace(fragmentLinkPattern, (href, prefix, id) => {
    const link = links.get(id)
    return link ? prefix + link.id + '"' : href
  })
}

function sectionUrl (from, to, id) {
  const relative = path.relative(path.dirname(from + '.'), to)
  const url = to.endsWith('/') ? (relative || '.') + '/' : relative || '../' + path.basename(to)
  return url.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '#' + id
}

// Assemble AsciiDoc before conversion so Antora xrefs, images and duplicate
// section IDs are resolved by Assembler, rather than concatenating HTML pages.
module.exports.register = function ({ config = {} }) {
  const exports = new Set()
  const originalNavigation = new Map()

  this.on('contentClassified', ({ contentCatalog }) => {
    if (!contentCatalog.publishableFamilies)
      throw new Error('MEGA requires Antora 3.2 or newer')
  })
  this.on('navigationBuilt', ({ contentCatalog }) => {
    // Retain the published reading order, then include pages omitted from nav.
    // Only the assembly sees the supplemental list; normal navigation is unchanged.
    contentCatalog.getComponents().forEach(({ versions }) => versions.forEach((cv) => {
      const listed = new Set()
      const visit = (items = []) => items.forEach((item) => {
        if (item.url) listed.add(item.url.split('#')[0])
        visit(item.items)
      })
      visit(cv.navigation)
      listed.add(cv.url)
      const extra = contentCatalog.findBy({ component: cv.name, version: cv.version, family: 'page' })
        .filter((page) => page.out && !listed.has(page.pub.url))
        .sort((a, b) => a.pub.url.localeCompare(b.pub.url))
      if (!cv.navigation || !extra.length) return
      originalNavigation.set(cv, cv.navigation)
      cv.navigation = cv.navigation.concat({
        content: 'Supplementary pages',
        root: true,
        items: extra.map((page) => ({
          content: page.asciidoc.navtitle || page.src.relative,
          url: page.pub.url,
          urlType: 'internal',
        })),
      })
    }))
  })

  const converter = {
    backend: 'html-single',
    format: 'html',
    extname: '.html',
    mediaType: 'text/html',
    async convert (file, attributes) {
      const { loadAsciiDoc } = this.getFunctions()
      const { contentCatalog, siteAsciiDocConfig } = this.getVariables()
      const doc = loadAsciiDoc(file, contentCatalog, {
        antoraResourceRefs: false,
        attributes: Object.assign({}, attributes, { 'toc!': '', 'source-highlighter': 'highlightjs' }),
        docdir: attributes.docdir,
        docfile: attributes.docfile,
        extensions: siteAsciiDocConfig.extensions,
        safe: 'unsafe',
        standalone: false,
      })
      // The UI supplies the document h1. Render the assembly's top-level
      // sections as h1 too, with their descendants one heading level below.
      doc.findBy({ context: 'section' }).forEach((section) => {
        section.setLevel(Math.max(0, section.getLevel() - 1))
      })
      exports.add(file)
      return Buffer.from(doc.withLogger ? doc.withLogger(() => doc.convert()) : doc.convert())
    },
  }

  configure(this, converter, {
    configSource: {
      componentVersions: config.components || ['**', '!**@top'],
      assembly: { rootLevel: 0, sectionMergeStrategy: 'enclose', linkReferenceStyle: 'relative' },
      build: { dir: config.buildDir || './build/mega', keepSource: true, processLimit: 1 },
    },
  })

  this.on('navigationBuilt', ({ contentCatalog }) => {
    originalNavigation.forEach((navigation, cv) => {
      cv.navigation = navigation
    })
    const pages = contentCatalog.getPages().slice()
    for (const file of contentCatalog.findBy({ family: 'export' })) {
      // Only wrap exports produced by this converter.
      if (!exports.has(file)) continue
      // Keep the export depth so relative images and attachments still resolve.
      const dirname = path.join(file.out.dirname, '..', 'full')
      const out = { ...file.out, dirname, basename: 'index.html', path: path.join(dirname, 'index.html') }
      const pub = { ...file.pub, url: path.join(path.dirname(file.pub.url), '..', 'full/') }
      const entries = []
      let contents = file.contents.toString()
      const ids = new Set(Array.from(contents.matchAll(/\bid="([^"]+)"/g), (match) => match[1]))
      const fullLinks = publicAnchors(contents, ids)
      for (const page of pages) {
        const entry = ((page.assembler && page.assembler.exports) || []).find((it) => it.file === file)
        if (!entry) continue
        if (entry.root && entry.fragment && !ids.has(entry.fragment.slice(1))) {
          const id = entry.fragment.slice(1).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
          contents = `<div id="${id}"></div>\n` + contents
          ids.add(entry.fragment.slice(1))
        }
        const originalId = entry.fragment && entry.fragment.slice(1)
        const pageId = fullLinks.get(originalId)?.id || originalId
        const fragment = pageId ? '#' + pageId : ''
        if (pageId && page.contents) {
          const original = page.contents.toString()
          const pageIds = new Set(Array.from(original.matchAll(/\bid="([^"]+)"/g), (match) => match[1]))
          if (!pageIds.has(pageId)) page.asciidoc.attributes['page-mode-id'] = pageId
          const shortId = slug(originalId.split(':').pop())
          if (shortId && shortId !== pageId && !pageIds.has(shortId)) page.asciidoc.attributes['page-mode-alias'] = shortId
          const links = new Map()
          for (const [, id] of original.matchAll(anchorPattern)) {
            const section = fullLinks.get(originalId + ':::' + id)
            if (!section) continue
            links.set(id, { id: section.id, url: sectionUrl(page.pub.url, pub.url, section.id) })
            section.url = sectionUrl(pub.url, page.pub.url, section.id)
          }
          page.contents = Buffer.from(linkAnchors(original, links))
        }
        entries.push({ url: page.pub.url, fragment, title: page.asciidoc.navtitle })
        Object.assign(page.asciidoc.attributes, {
          'page-mega-url': pub.url + fragment,
          'page-pages-url': page.pub.url,
        })
      }
      if (!entries.length) continue
      contents = linkAnchors(contents, fullLinks)
      const { component, version } = file.src
      const cv = contentCatalog.getComponentVersion(component, version)
      const start = entries.find((entry) => entry.url === cv.url) || entries[0]
      contentCatalog.removeFile(file)
      contentCatalog.addFile({
        src: { component, version, module: 'ROOT', family: 'page', relative: 'full/index.adoc' },
        pub,
        out,
        contents: Buffer.from(contents),
        title: cv.title,
        asciidoc: {
          attributes: {
            'page-mega': true,
            'page-mega-url': pub.url,
            'page-pages-url': start.url,
            'page-mega-pages': JSON.stringify(entries),
          },
        },
      })
    }
  })
}
