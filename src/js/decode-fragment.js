'use strict'

module.exports = function decodeFragment (hash) {
  const id = hash.slice(1)
  if (!id.includes('%')) return id
  try {
    return decodeURIComponent(id)
  } catch {
    // A malformed escape can be part of a literal element ID.
    return id
  }
}
