;(function () {
  'use strict'

  var decodeFragment = require('./decode-fragment')
  var scrollItemToMidpoint = require('./scroll-item-to-midpoint')

  var SECT_CLASS_RX = /^sect(\d)$/

  var navContainer = document.querySelector('.nav-container')
  var navToggle = document.querySelector('.nav-toggle')
  if (!navContainer && (!navToggle || (navToggle.hidden = true))) return
  var nav = navContainer.querySelector('.nav')
  var navMenuToggle = navContainer.querySelector('.nav-menu-toggle')

  navToggle.addEventListener('click', showNav)
  navContainer.addEventListener('click', trapEvent)
  navContainer.addEventListener('click', function (event) {
    if (event.target.closest('a[href]') && navToggle.classList.contains('is-active')) hideNav(event)
  })
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && navToggle.classList.contains('is-active') && !navContainer.querySelector('details[open]')) {
      hideNav(event)
      navToggle.focus()
    }
  })
  window.addEventListener('resize', function () {
    nav.style.height = ''
    if (window.innerWidth >= 1024 && navToggle.classList.contains('is-active')) hideNav()
  })

  document.addEventListener('drawer-open', function (event) {
    if (event.detail !== 'nav') hideNav()
  })

  var menuPanel = navContainer.querySelector('.nav-panel-menu')
  if (!menuPanel) return

  var initiallyExpanded = find(menuPanel, '.nav-item.is-active')
  var currentPageItem = menuPanel.querySelector('.is-current-page')
  var originalPageItem = currentPageItem
  if (currentPageItem) {
    activateCurrentPath(currentPageItem)
    scrollItemToMidpoint(menuPanel, currentPageItem.querySelector('.nav-link'))
  } else {
    menuPanel.scrollTop = 0
  }

  find(menuPanel, '.nav-item-toggle').forEach(function (btn) {
    var li = btn.parentElement
    btn.addEventListener('click', toggleActive.bind(li))
    var navItemSpan = findNextElement(btn, '.nav-text')
    if (navItemSpan) {
      navItemSpan.style.cursor = 'pointer'
      navItemSpan.addEventListener('click', toggleActive.bind(li))
    }
  })

  if (navMenuToggle && menuPanel.querySelector('.nav-item-toggle')) {
    navMenuToggle.style.display = ''
    navMenuToggle.addEventListener('click', function () {
      var collapse = !this.classList.toggle('is-active')
      find(menuPanel, '.nav-item > .nav-item-toggle').forEach(function (btn) {
        setExpanded(btn.parentElement, !collapse)
      })
      if (currentPageItem) {
        if (collapse) activateCurrentPath(currentPageItem)
        scrollItemToMidpoint(menuPanel, currentPageItem.querySelector('.nav-link'))
      } else {
        menuPanel.scrollTop = 0
      }
    })
  }

  // NOTE prevent text from being selected by double click
  menuPanel.addEventListener('mousedown', function (e) {
    if (e.detail > 1) e.preventDefault()
  })

  function onHashChange () {
    var navLink
    var hash = window.location.hash
    if (hash) {
      var fragment = decodeFragment(hash)
      navLink = fragmentLinks.get(fragment)
      if (!navLink) {
        var targetNode = document.getElementById(fragment)
        if (targetNode) {
          var current = targetNode
          var ceiling = document.querySelector('article.doc')
          while ((current = current.parentNode) && current !== ceiling) {
            var id = current.id
            // NOTE: look for section heading
            if (!id && (id = SECT_CLASS_RX.test(current.className))) id = (current.firstElementChild || {}).id
            if (id && (navLink = fragmentLinks.get(id))) break
          }
        }
      }
    }
    var navItem
    if (navLink) {
      navItem = navLink.parentNode
    } else if (originalPageItem) {
      navLink = (navItem = originalPageItem).querySelector('.nav-link')
    } else {
      return
    }
    if (navItem === currentPageItem) return
    find(menuPanel, '.nav-item.is-active').forEach(function (el) {
      setExpanded(el, false)
      el.classList.remove('is-current-path', 'is-current-page')
    })
    initiallyExpanded.forEach(function (el) {
      setExpanded(el, true)
    })
    navItem.classList.add('is-current-page')
    currentPageItem = navItem
    activateCurrentPath(navItem)
    scrollItemToMidpoint(menuPanel, navLink)
  }

  var fragmentLinks = new Map()
  find(menuPanel, '.nav-link[href^="#"]').forEach(function (link) {
    var id = decodeFragment(link.hash)
    if (!fragmentLinks.has(id)) fragmentLinks.set(id, link)
  })
  if (fragmentLinks.size) {
    if (window.location.hash) onHashChange()
    window.addEventListener('hashchange', onHashChange)
  }

  function activateCurrentPath (navItem) {
    var ancestorClasses
    var ancestor = navItem.parentNode
    while (!(ancestorClasses = ancestor.classList).contains('nav-menu')) {
      if (ancestor.tagName === 'LI' && ancestorClasses.contains('nav-item')) {
        setExpanded(ancestor, true)
        ancestorClasses.add('is-current-path')
      }
      ancestor = ancestor.parentNode
    }
    setExpanded(navItem, true)
  }

  function setExpanded (item, expanded) {
    item.classList.toggle('is-active', expanded)
    var button = item.querySelector(':scope > .nav-item-toggle')
    if (button) button.setAttribute('aria-expanded', String(expanded))
  }

  function toggleActive () {
    var expanded = !this.classList.contains('is-active')
    setExpanded(this, expanded)
    if (expanded) {
      var padding = parseFloat(window.getComputedStyle(this).marginTop)
      var rect = this.getBoundingClientRect()
      var menuPanelRect = menuPanel.getBoundingClientRect()
      var overflowY = (rect.bottom - menuPanelRect.top - menuPanelRect.height + padding).toFixed()
      if (overflowY > 0) menuPanel.scrollTop += Math.min((rect.top - menuPanelRect.top - padding).toFixed(), overflowY)
    }
  }

  function showNav (e) {
    if (navToggle.classList.contains('is-active')) return hideNav(e)
    trapEvent(e)
    document.dispatchEvent(new CustomEvent('drawer-open', { detail: 'nav' }))
    var html = document.documentElement
    html.classList.add('is-clipped--nav')
    navToggle.classList.add('is-active')
    navToggle.setAttribute('aria-expanded', 'true')
    navContainer.classList.add('is-active')
    var bounds = nav.getBoundingClientRect()
    var expectedHeight = window.innerHeight - Math.round(bounds.top)
    if (Math.round(bounds.height) !== expectedHeight) nav.style.height = expectedHeight + 'px'
    if (currentPageItem) {
      var panel = window.getComputedStyle(menuPanel).overflowY === 'visible' ? nav : menuPanel
      scrollItemToMidpoint(panel, currentPageItem.querySelector('.nav-link'))
    }
    html.addEventListener('click', hideNav)
  }

  function hideNav (e) {
    if (e) trapEvent(e)
    var html = document.documentElement
    html.classList.remove('is-clipped--nav')
    navToggle.classList.remove('is-active')
    navToggle.setAttribute('aria-expanded', 'false')
    navContainer.classList.remove('is-active')
    navContainer.querySelectorAll('details[open]').forEach(function (details) {
      details.open = false
    })
    html.removeEventListener('click', hideNav)
  }

  function trapEvent (e) {
    e.stopPropagation()
  }

  function find (from, selector) {
    return [].slice.call(from.querySelectorAll(selector))
  }

  function findNextElement (from, selector) {
    var el = from.nextElementSibling
    return el && selector ? el[el.matches ? 'matches' : 'msMatchesSelector'](selector) && el : el
  }
})()
