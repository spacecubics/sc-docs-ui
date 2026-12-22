;(function () {
  'use strict'

  var article = document.querySelector('article.doc')
  if (!article) return
  var toolbar = document.querySelector('.toolbar')
  var supportsScrollToOptions = 'scrollTo' in document.documentElement

  function decodeFragment (hash) {
    return hash && (~hash.indexOf('%') ? decodeURIComponent(hash) : hash).slice(1)
  }

  function computePosition (el, sum) {
    return article.contains(el) ? computePosition(el.offsetParent, el.offsetTop + sum) : sum
  }

  function jumpToAnchor (e) {
    if (e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      e.preventDefault()
    }
    // Let a modal handle its own targets or restore the document first.
    if (!document.dispatchEvent(new window.CustomEvent('doc:fragment-jump', {
      cancelable: true,
      detail: { target: this, updateHash: !!e },
    }))) return
    if (e) window.location.hash = '#' + this.id
    var y = computePosition(this, 0) - toolbar.getBoundingClientRect().bottom
    var instant = e === false && supportsScrollToOptions
    instant ? window.scrollTo({ left: 0, top: y, behavior: 'instant' }) : window.scrollTo(0, y)
  }

  function jumpOnLoad () {
    var fragment, target
    if ((fragment = decodeFragment(window.location.hash)) && (target = document.getElementById(fragment))) {
      jumpToAnchor.call(target, false)
      setTimeout(jumpToAnchor.bind(target, false), 250)
    }
  }

  // Mode links use native fragment navigation and CSS scroll margins.
  if (!document.querySelector('.page-mode')) window.addEventListener('load', jumpOnLoad, { once: true })

  Array.prototype.slice.call(document.querySelectorAll('a[href^="#"]')).forEach(function (el) {
    var fragment, target
    if ((fragment = decodeFragment(el.hash)) && (target = document.getElementById(fragment))) {
      el.addEventListener('click', jumpToAnchor.bind(target))
    }
  })
})()
