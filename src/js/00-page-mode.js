;(function () {
  'use strict'

  var switcher = document.querySelector('.page-mode')
  if (!switcher) return
  var picker = switcher.querySelector('details')
  document.addEventListener('click', function (event) {
    if (!picker.contains(event.target) || event.target.closest('a')) picker.open = false
  })
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && picker.open) {
      picker.open = false
      picker.querySelector('summary').focus()
    }
  })
  var full = switcher.hasAttribute('data-mega-pages')
  var modeLink = switcher.querySelector('a:not([aria-current])')
  var fallback = modeLink.getAttribute('href')
  var toolbar = document.querySelector('.toolbar')
  var headings = document.querySelectorAll('article.doc :is(h1,h2,h3,h4,h5,h6,table[data-mode-href])[id]')
  function updateSection () {
    // Allow rounding at fractional font sizes without selecting the next subheading.
    var top = (toolbar ? toolbar.getBoundingClientRect().bottom : 0) + 2
    var section
    for (var i = 0; i < headings.length; i++) {
      var heading = headings[i]
      if (!heading.getClientRects().length) continue
      if (heading.getBoundingClientRect().top > top) break
      section = heading
    }
    // Near the end of a short page the fragment cannot reach the toolbar.
    if (window.innerHeight + window.pageYOffset + 2 >= document.documentElement.scrollHeight) {
      var target = document.querySelector('article.doc :target')
      var linked = target && target.closest('[data-mode-href]')
      if (linked && linked.getBoundingClientRect().top >= top - 4) section = linked
    }
    modeLink.setAttribute('href', (section && section.dataset.modeHref) || fallback)
  }
  picker.addEventListener('toggle', function () {
    if (picker.open) updateSection()
  })
  if (!full) {
    window.addEventListener('scroll', function () {
      if (picker.open) updateSection()
    }, { passive: true })
    return
  }
  var pages = JSON.parse(switcher.dataset.megaPages)
  var pagesLink = switcher.querySelector('[data-page-mode-pages]')
  // Resolve from the site root, including deployments below a URL prefix.
  var initial = pages.filter(function (page) {
    return new URL(pagesLink.href).pathname.endsWith(page.url)
  })[0] || pages[0]
  var sitePrefix = new URL(pagesLink.href).pathname.slice(0, -initial.url.length)
  pages.forEach(function (page) {
    page.href = sitePrefix + page.url
    page.target = page.fragment && document.getElementById(decodeURIComponent(page.fragment.slice(1)))
  })
  document.querySelectorAll('.nav-menu a[href]').forEach(function (link) {
    var target = new URL(link.href)
    if (target.origin !== window.location.origin) return
    var page = pages.filter(function (entry) {
      return target.pathname === entry.href
    })[0]
    if (page && page.target && !target.hash) link.setAttribute('href', page.fragment)
  })
  var ordered = pages.filter(function (page) {
    return page.target
  }).sort(function (a, b) {
    return a.target === b.target ? 0 : a.target.compareDocumentPosition(b.target) & 4 ? -1 : 1
  })
  // A chapter without its own page starts at the heading above its first page.
  ordered.forEach(function (page, index) {
    if (!page.target.matches('.sect1 > h2')) return
    var chapter = page.target.parentElement.previousElementSibling
    if (chapter && chapter.matches('h1.sect0') && (!index || ordered[index - 1].target !== chapter)) page.target = chapter
  })
  var pending = false
  function update () {
    pending = false
    var current = initial
    var top = (toolbar ? toolbar.getBoundingClientRect().bottom : 0) + 48
    if (ordered.length && window.pageYOffset > 0 &&
      window.innerHeight + window.pageYOffset + 2 >= document.documentElement.scrollHeight) {
      current = ordered[ordered.length - 1]
    } else {
      ordered.some(function (page) {
        if (page.target.getBoundingClientRect().top > top) return true
        current = page
        return false
      })
    }
    fallback = current.href + (current.fragment || '')
    if (picker.open) updateSection()
    else pagesLink.setAttribute('href', fallback)
    pagesLink.title = current.title || 'Read as separate pages'
  }
  window.addEventListener('scroll', function () {
    if (!pending) {
      pending = true
      window.requestAnimationFrame(update)
    }
  }, { passive: true })
  window.addEventListener('load', update)
  update()
})()
