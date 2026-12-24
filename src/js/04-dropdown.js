;(function () {
  'use strict'

  var dropdowns = document.querySelectorAll('details.dropdown')
  if (!dropdowns.length) return

  // The mobile navigation stops click propagation during bubbling.
  document.addEventListener('click', function (event) {
    dropdowns.forEach(function (dropdown) {
      if (dropdown.open && (!dropdown.contains(event.target) || event.target.closest('a'))) dropdown.open = false
    })
  }, true)

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return
    dropdowns.forEach(function (dropdown) {
      if (!dropdown.open) return
      dropdown.open = false
      dropdown.querySelector('summary').focus()
    })
  })
})()
