'use strict'

module.exports = (page, components) => {
  const config = page.origin?.descriptor?.ext?.catalog || {}
  const layout = config.layout === 'cards' ? 'cards' : 'list'
  const metadata = config.products || {}
  // Reserve language editions before applying the configured product order.
  const variations = new Set(Object.values(metadata).flatMap((product) => product?.['lang-variations'] || []))
  const remaining = new Map(Object.values(components || {}).filter((c) => c.name !== 'top').map((c) => [c.name, c]))
  const products = []
  function addProduct (name, product = {}) {
    const members = []
    for (const key of [name, ...(product['lang-variations'] || [])]) {
      const component = remaining.get(key)
      if (!component) continue
      members.push(component)
      remaining.delete(key)
    }
    if (!members.length) return
    const editions = members.map((component) => {
      const latest = component.latest || component.latestVersion
      const lang = latest?.asciidoc?.attributes?.['page-lang']
      const label = members.length === 1 ? 'Open' : lang === 'ja' ? 'Japanese' : 'English'
      return { label, url: latest?.url || component.url }
    })
    products.push({ ...product, title: product.title || members[0].title || name, editions })
  }
  for (const [name, product] of Object.entries(metadata)) {
    if (!variations.has(name)) addProduct(name, product ?? {})
  }
  for (const name of remaining.keys()) addProduct(name)
  if (!products.length) return
  return {
    layout,
    cards: layout === 'cards',
    heading: config.heading || 'Browse documents',
    products,
  }
}
