;(function () {
  'use strict'

  var controls = []
  document.querySelectorAll('.toolbar > [data-mobile-target]').forEach(function (element) {
    var target = document.getElementById(element.dataset.mobileTarget)
    if (!target) return
    var marker = document.createComment('Header control')
    element.before(marker)
    controls.push({ element: element, marker: marker, target: target })
  })
  if (!controls.length) return

  var mobile = window.matchMedia('(max-width: 1023.5px)')
  function relocate () {
    controls.forEach(function (control) {
      control.element.querySelectorAll('details[open]').forEach(function (details) {
        details.open = false
      })
      if (control.element.matches('details')) control.element.open = false
      if (mobile.matches) control.target.appendChild(control.element)
      else control.marker.after(control.element)
    })
  }
  mobile.addEventListener('change', relocate)
  relocate()
})()
