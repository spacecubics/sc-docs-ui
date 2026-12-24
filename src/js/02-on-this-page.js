;(function () {
  'use strict'

  var sidebar = document.querySelector('aside.toc.sidebar')
  if (!sidebar) return
  if (document.querySelector('body.-toc')) return sidebar.parentNode.removeChild(sidebar)
  var levels = parseInt(sidebar.dataset.levels || 2, 10)
  if (levels < 0) return sidebar.parentNode.removeChild(sidebar)

  var articleSelector = 'article.doc'
  var article = document.querySelector(articleSelector)
  if (!article) return
  var headingsSelector = []
  for (var level = 0; level <= levels; level++) {
    var headingSelector = [articleSelector]
    if (level) {
      for (var l = 1; l <= level; l++) headingSelector.push((l === 2 ? '.sectionbody>' : '') + '.sect' + l)
      headingSelector.push('h' + (level + 1) + '[id]' + (level > 1 ? ':not(.discrete)' : ''))
    } else {
      headingSelector.push('h1[id].sect0')
    }
    headingsSelector.push(headingSelector.join('>'))
  }
  var headings = find(headingsSelector.join(','), article.parentNode)
  var figures = collectCaptionEntries(article, '.imageblock > .title, .videoblock > .title', 'figure')
  var tables = collectCaptionEntries(article, 'table.tableblock > caption', 'table')
  if (!headings.length && !figures.length && !tables.length) return sidebar.parentNode.removeChild(sidebar)

  var lastActiveFragment
  var links = {}
  var headingBaseLevel = headings.some(function (heading) {
    return heading.nodeName === 'H1'
  }) ? 1 : 2
  var contentsList = headings.length
    ? headings.reduce(function (accum, heading) {
        var link = document.createElement('a')
        link.textContent = heading.textContent
        links[(link.href = '#' + heading.id)] = link
        var listItem = document.createElement('li')
        var depth = parseInt(heading.nodeName.slice(1), 10) - headingBaseLevel
        listItem.dataset.level = depth + 1
        listItem.style.setProperty('--toc-depth', depth)
        listItem.appendChild(link)
        accum.appendChild(listItem)
        return accum
      }, document.createElement('ul'))
    : undefined

  var menu = sidebar.querySelector('.toc-menu')
  if (!menu) (menu = document.createElement('div')).className = 'toc-menu'

  var sections = document.createElement('div')
  sections.className = 'toc-sections'
  if (contentsList) sections.appendChild(createSection(sidebar.dataset.title || 'Contents', contentsList))
  if (figures.length) sections.appendChild(createSection('Figures', createCaptionList(figures)))
  if (tables.length) sections.appendChild(createSection('Tables', createCaptionList(tables)))
  menu.appendChild(sections)

  var embeddedDetails = article.querySelector(':scope > aside.toc.embedded > details')
  if (embeddedDetails) embeddedDetails.appendChild(menu.cloneNode(true))

  var tocToggle = document.querySelector('.toc-toggle')
  if (tocToggle) {
    tocToggle.hidden = false
    tocToggle.addEventListener('click', function (event) {
      event.stopPropagation()
      var open = !sidebar.classList.contains('is-active')
      document.dispatchEvent(new CustomEvent('drawer-open', { detail: 'toc' }))
      sidebar.classList.toggle('is-active', open)
      tocToggle.setAttribute('aria-expanded', String(open))
      document.documentElement.classList.toggle('is-clipped--toc', open)
      if (open) sidebar.querySelector('a').focus()
    })
    document.addEventListener('click', function (event) {
      if (!sidebar.contains(event.target) || event.target.closest('a')) closeToc()
    })
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && sidebar.classList.contains('is-active')) {
        closeToc()
        tocToggle.focus()
      }
    })
    document.addEventListener('drawer-open', function (event) {
      if (event.detail !== 'toc') closeToc()
    })
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1280) closeToc()
    })
  }

  function closeToc () {
    sidebar.classList.remove('is-active')
    tocToggle.setAttribute('aria-expanded', 'false')
    document.documentElement.classList.remove('is-clipped--toc')
  }

  window.addEventListener('load', function () {
    onScroll()
    window.addEventListener('scroll', onScroll)
  })

  function onScroll () {
    var scrolledBy = window.pageYOffset
    var buffer = getNumericStyleVal(document.documentElement, 'fontSize') * 1.15
    var header = document.querySelector('.header')
    var ceil = header ? header.getBoundingClientRect().bottom : 0
    if (scrolledBy && window.innerHeight + scrolledBy + 2 >= document.documentElement.scrollHeight) {
      lastActiveFragment = Array.isArray(lastActiveFragment) ? lastActiveFragment : Array(lastActiveFragment || 0)
      var activeFragments = []
      var lastIdx = headings.length - 1
      headings.forEach(function (heading, idx) {
        var fragment = '#' + heading.id
        if (idx === lastIdx || heading.getBoundingClientRect().top + getNumericStyleVal(heading, 'paddingTop') > ceil) {
          activeFragments.push(fragment)
          if (lastActiveFragment.indexOf(fragment) < 0) links[fragment].classList.add('is-active')
        } else if (~lastActiveFragment.indexOf(fragment)) {
          links[lastActiveFragment.shift()].classList.remove('is-active')
        }
      })
      if (contentsList && contentsList.scrollHeight > contentsList.offsetHeight) {
        contentsList.scrollTop = contentsList.scrollHeight - contentsList.offsetHeight
      }
      lastActiveFragment = activeFragments.length > 1 ? activeFragments : activeFragments[0]
      return
    }
    if (Array.isArray(lastActiveFragment)) {
      lastActiveFragment.forEach(function (fragment) {
        links[fragment].classList.remove('is-active')
      })
      lastActiveFragment = undefined
    }
    var activeFragment
    headings.some(function (heading) {
      if (heading.getBoundingClientRect().top + getNumericStyleVal(heading, 'paddingTop') - buffer > ceil) return true
      activeFragment = '#' + heading.id
    })
    if (activeFragment) {
      if (activeFragment === lastActiveFragment) return
      if (lastActiveFragment) links[lastActiveFragment].classList.remove('is-active')
      var activeLink = links[activeFragment]
      activeLink.classList.add('is-active')
      if (menu.scrollHeight > menu.offsetHeight) {
        menu.scrollTop = Math.max(0, activeLink.offsetTop + activeLink.offsetHeight - menu.offsetHeight)
      }
      lastActiveFragment = activeFragment
    } else if (lastActiveFragment) {
      links[lastActiveFragment].classList.remove('is-active')
      lastActiveFragment = undefined
    }
  }

  function find (selector, from) {
    return [].slice.call((from || document).querySelectorAll(selector))
  }

  function collectCaptionEntries (root, selector, prefix) {
    return find(selector, root).map(function (caption, index) {
      var target = caption.parentNode
      if (!target.id) target.id = prefix + '-' + (index + 1)
      return { id: target.id, text: caption.textContent.trim() }
    }).filter(function (entry) {
      return entry.text
    })
  }

  function createCaptionList (entries) {
    return entries.reduce(function (accum, entry) {
      var link = document.createElement('a')
      link.textContent = entry.text
      link.href = '#' + entry.id
      var listItem = document.createElement('li')
      listItem.appendChild(link)
      accum.appendChild(listItem)
      return accum
    }, document.createElement('ul'))
  }

  function createSection (label, list) {
    var section = document.createElement('div')
    section.className = 'toc-section'
    var sectionTitle = document.createElement('h3')
    sectionTitle.textContent = label
    section.appendChild(sectionTitle)
    section.appendChild(list)
    return section
  }

  function getNumericStyleVal (el, prop) {
    return parseFloat(window.getComputedStyle(el)[prop])
  }
})()
