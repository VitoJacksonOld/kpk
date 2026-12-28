const field = document.querySelector('[name=q]'),
  select = document.querySelector('select'),
  results = document.querySelector('#results')
const params = new URLSearchParams(location.search)
const old = [
  '',
  'sector',
  'sector',
  'sector',
  'sector',
  'groups',
  'people',
  'science',
  'mutants',
  'places',
  '',
  'mutants',
  'events'
]
field.value = params.get('q') || ''
select.value = params.get('cat') || old[Number(location.hash.split('section-')[1])] || ''
const norm = (s) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
    .replace(/x/g, 'х')
const entries = book.map(([url, title, cat, group, text, aliases]) => ({
  url,
  title,
  cat,
  group,
  text,
  key: norm(title),
  aliases: aliases.split('|').map(norm),
  content: norm(text)
}))
const factions = [
  ['all', 'Усі', '#efb968', ''],
  ['chemist', 'Хіміки', '#ff8877', 'karp mendeleev ahapit shtukatur zliuka'],
  ['ghost', 'Привиди', '#70b8ff', 'nepal sever sivyi alpha bravo ahapit lys lima zliuka'],
  ['bandits', 'Бандити', '#eac076', 'lys lima'],
  ['free', 'Вільні', '#b6d79b', 'alona assistant hrach archi zhyvchyk'],
  ['volia', 'Воля', '#91d5c8', 'shtukatur zliuka lukash'],
  ['peace', 'Спокій', '#cca9ed', 'khors muza']
]
const tags = new Map()
for (const [id, , , names] of factions)
  for (const name of names.split(' ').filter(Boolean)) {
    const url = 'entry-' + name + '.html'
    if (!tags.has(url)) tags.set(url, [])
    tags.get(url).push(id)
  }
let selected = factions.some(([id]) => id === params.get('faction')) ? params.get('faction') : 'all'
const filters = document.createElement('div')
filters.className = 'affiliations'
filters.setAttribute('role', 'group')
filters.setAttribute('aria-label', 'Фракції персонажів')
for (const [id, label, color] of factions) {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = label
  b.dataset.id = id
  b.style.setProperty('--tag', color)
  b.onclick = () => {
    selected = id
    render()
    b.focus({ preventScroll: true })
  }
  filters.append(b)
}
function render() {
  const q = norm(field.value),
    cat = select.value
  function updateSearchURL() {
    if (cat && cat !== 'people') selected = 'all'
    for (const b of filters.children) b.setAttribute('aria-pressed', String(b.dataset.id === selected))
    const state = new URLSearchParams()
    if (field.value) state.set('q', field.value)
    if (selected !== 'all') state.set('faction', selected)
    if (cat) state.set('cat', cat)
    if (location.protocol !== 'file:')
      history.replaceState(null, '', location.pathname + (state.size ? '?' + state : ''))
  }
  updateSearchURL()
  results.replaceChildren()
  let count = 0
  const direct = (e) => e.key.includes(q) || e.aliases.some((a) => a.includes(q))
  const options = Array.from(select.options).slice(1)
  if (q) options.unshift({ value: 'direct', text: 'Назви та позивні' })
  for (const option of options) {
    const first = option.value === 'direct'
    if (!first && cat && option.value !== cat) continue
    const people = option.value === 'people'
    const list = entries.filter((e) => {
      if (cat && cat !== e.cat) return false
      if (first) return e.cat !== 'people' && direct(e)
      if (e.cat !== option.value) return false
      const match = direct(e)
      return !q || (match ? people : e.content.includes(q) || norm(e.group).includes(q))
    })
    if (!list.length && !(people && (cat === 'people' || selected !== 'all'))) continue
    if (people && selected !== 'all') {
      for (let i = list.length - 1; i >= 0; i--)
        if (!(tags.get(list[i].url) || []).includes(selected)) list.splice(i, 1)
    }
    count += list.length
    const title = document.createElement('h2'),
      shelf = document.createElement('div')
    title.textContent = option.text
    shelf.className = 'shelf'
    results.append(title)
    if (people) results.append(filters)
    if (!list.length) {
      const empty = document.createElement('p')
      empty.textContent = 'Персонажів за цим запитом не знайдено.'
      results.append(empty)
      continue
    }
    results.append(shelf)
    function appendMatches() {
      for (const e of list) {
        const a = document.createElement('a')
        a.href = e.url
        a.textContent = e.title
        if (e.group) {
          const small = document.createElement('small')
          small.textContent = e.group
          a.append(small)
        }
        if (q) {
          const snip = document.createElement('small')
          const pos = e.text.toLowerCase().indexOf(field.value.trim().toLowerCase())
          const start = Math.max(0, pos - 40)
          snip.textContent =
            (start ? '…' : '') + e.text.slice(start, start + 130) + (start + 130 < e.text.length ? '…' : '')
          a.append(snip)
        }
        shelf.append(a)
      }
    }
    appendMatches()
  }
  document.querySelector('#total').textContent = count
    ? 'Статей у добірці — ' + count
    : filters.isConnected
      ? ''
      : 'Збігів немає. Скороти запит або вибери всі розділи.'
}
field.oninput = select.onchange = render
field.form.onsubmit = (event) => {
  event.preventDefault()
  render()
}
render()
