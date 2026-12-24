'use strict'

module.exports = function scrollItemToMidpoint (panel, el) {
  const item = el.getBoundingClientRect()
  const top = panel.scrollTop + item.top - panel.getBoundingClientRect().top
  panel.scrollTop = Math.max(0, top + (item.height - panel.clientHeight) / 2)
}
