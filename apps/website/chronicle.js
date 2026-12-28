// The fourth lane begins at the rescue marker and changes colour at the rename.
function chronicleRails(event, rails) {
  if (event.period === 'До гри 1' || event.period === 'Гра 1' || event.period === 'Між іграми 1 і 2')
    return rails.filter((style) => !style.startsWith('--x:3;'))
  if (event.period !== 'Гра 2') return rails
  return rails.map((style) =>
    style.startsWith('--x:3;')
      ? '--x:3;--c:#bd895e;top:' + (event.id === '10' ? '30px' : '0') + ';bottom:0'
      : style
  )
}
function appendStory({ between, caption, period, e, body, node, minor, paragraphs, link }) {
  const meta = [
    between && caption,
    period.id,
    e.meta,
    !between && caption.match(/\d{2}\.\d{2}\.\d{4}/)?.[0],
    e.groups.join(' / ')
  ]
    .filter(Boolean)
    .join(' · ')
  body.append(node('small', meta))
  if (e.extra) body.insertAdjacentHTML('beforeend', e.extra)
  if (minor && (e.photo || e.img)) {
    const img = node('img', '', 'note-art')
    img.src = e.photo || e.img
    img.alt = ''
    body.append(img)
  }
  const parts = paragraphs(e)
  body.append(node('h3', e.title), ...parts)
  recordings(e, parts)
  const permalink = node('a', 'Сторінка події')
  permalink.href = '/event-' + e.id
  body.append(permalink, node('br'))
  if (e.source) body.append(node('small', e.source), node('br'))
  for (const k of e.links || []) {
    const l = link(k)
    l.insertAdjacentHTML(
      'beforeend',
      '<svg aria-hidden="true" viewBox="0 0 16 16" style="display:inline-block;width:.85em;height:.85em;margin:0 0 0 .25em;vertical-align:baseline"><path d="M3 13 13 3M4 3h9v9"/></svg>'
    )
    l.target = '_blank'
    l.rel = 'noopener'
    body.append(l)
  }
  if (e.tail) body.insertAdjacentHTML('beforeend', e.tail)
}
function appendReadingCard({
  node,
  minor,
  lanes,
  first,
  last,
  color,
  e,
  colors,
  gradient,
  dot,
  lane,
  box,
  paragraphs,
  section
}) {
  const item = node('details', '', 'read-event' + (minor ? ' read-story' : ''))
  item.dataset.lanes = lanes.join(',')
  item.style.setProperty('--accent', first === last ? color(first) : '#edbc70')
  const summary = node('summary'),
    graph = node('div', '', 'branches')
  graph.setAttribute('aria-hidden', 'true')
  for (const style of chronicleRails(
    e,
    e.rails || colors.map((c, i) => '--x:' + i + ';--c:' + color(i) + ';top:0;bottom:0')
  )) {
    const line = node('i')
    line.style.cssText = style
    graph.append(line)
  }
  if (first !== last) {
    const join = node('b')
    join.style.cssText = '--x:' + first + ';width:' + (last - first) * 16 + 'px;background:' + gradient
    graph.append(join)
  }
  for (const n of lanes) {
    const point = node('em', '', n === 1.5 ? 'sector-mark' : '')
    point.style.cssText = '--x:' + n + ';--c:' + color(n)
    if (e.kind === 'story') point.classList.add('square')
    graph.append(point)
  }
  const label = node('div', '', 'event-label')
  const metaLabel = node('small')
  if (minor) metaLabel.append(dot.querySelector('svg').cloneNode(true))
  e.groups.forEach((g, i) => {
    if (i) metaLabel.append(' · ')
    const name = node('span', g)
    name.style.color = g === 'Дикі' ? '#d8a77e' : color(lane(g))
    metaLabel.append(name)
  })
  label.append(metaLabel, node('strong', e.title))
  if (!minor) {
    const lead = e.body.split('\n')[0]
    label.append(node('p', lead.length > 120 ? lead.slice(0, 120).replace(/\s+\S*$/, '') + '…' : lead))
    if (e.photo || e.img) {
      const pic = node('img')
      pic.alt = ''
      pic.loading = 'lazy'
      pic.src = e.photo || e.img
      summary.append(pic)
    }
  }
  summary.append(label)
  const full = node('div', '', 'event-full')
  summary.prepend(graph)
  item.append(summary, full)
  item.ontoggle = () => {
    if (!item.open) {
      full.querySelectorAll('audio').forEach((a) => a.pause())
      return
    }
    if (full.childElementCount) return
    window.marsOpen?.(box.id)
    const copy = paragraphs(e)
    full.append(...copy)
    recordings(e, copy)
    const more = node('a', 'Сторінка події')
    more.href = '/event-' + encodeURIComponent(e.id)
    full.append(more)
  }
  section.append(item)
}
function buildMarker({ minor, dot, lanes, box, first, last, gradient, e, body, together, row, node, color }) {
  if (minor) {
    dot.dataset.lane = lanes.join('')
    dot.setAttribute('aria-controls', box.id)
    dot.style.cssText += ';--from:' + (first + 0.5) * 25 + 'cqw;--to:' + (3.5 - last) * 25 + 'cqw'
    if (first !== last) dot.style.setProperty('--link', gradient)
    if (e.marker) dot.style.cssText = e.marker
    dot.innerHTML =
      '<svg class="story-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15"/></svg>'
    box.innerHTML = '<button class="close" aria-label="Закрити">×</button>'
    box.append(body)
    if (!together) {
      row.style.minHeight = '66px'
      dot.style.top = '12px'
    }
  } else {
    dot.href = '#' + box.id
    if (first !== last) {
      const bar = node('b')
      bar.style.cssText = '--x:' + first + ';width:' + (last - first) * 25 + '%;--link:' + gradient
      dot.append(bar)
    }
    for (const n of lanes) {
      const m = node('em', '', n === 1.5 ? 'sector' : '')
      m.style.cssText = '--x:' + n + ';--c:' + color(n)
      dot.append(m)
    }
    dot.append(node('strong', e.title))
    box.setAttribute('role', 'dialog')
    box.setAttribute('aria-modal', 'true')
    box.innerHTML =
      '<a tabindex="-1" aria-hidden="true"></a><article><a class="close" aria-label="Закрити">×</a></article>'
    box.querySelectorAll('a').forEach((a) => (a.href = '#' + row.id))
    const article = box.querySelector('article')
    if (e.photo || e.img) {
      const img = node('img', '', 'scene')
      img.src = e.photo || e.img
      img.alt = ''
      article.append(img)
    }
    article.append(body)
  }
}
function renderChronicle(events, periods, node, link, paragraphs, photo) {
  const main = document.querySelector('main')
  if (events.length) document.getElementById('chronicle-index')?.remove()
  const colors = ['#ff8877', '#70b8ff', '#eac076', '#b6d79b']
  const rank = (p) => (p === 'До гри 1' ? 0 : Number(p.match(/\d+/)[0]) + (p.startsWith('Між') ? 0.5 : 0))
  const lane = (g) => ({ Хіміки: 0, Привиди: 1, Бандити: 2, Вільні: 3, Дикі: 3, Спокій: 2.5, Сектор: 1.5 })[g]
  const order = (e) => e.order ?? Number.MAX_SAFE_INTEGER
  for (const period of periods.sort((a, b) => rank(a.id) - rank(b.id))) {
    const items = events.filter((e) => e.period === period.id).sort((a, b) => order(a) - order(b))
    if (!items.length) continue
    const between = period.id.startsWith('Між'),
      caption = period.label.split(' · ').slice(1).join(' · ')
    const section = node('section'),
      heading = node('h2', between && caption ? caption : period.id)
    heading.id =
      (between ? 'between-' : 'game-') + (period.id.startsWith('До') ? 0 : period.id.match(/\d+/)[0])
    heading.append(node('small', between && caption ? period.id : caption))
    section.append(heading)
    main.append(section)
    let previous = null
    function renderEvent(e) {
      const minor = e.kind === 'minor',
        lanes = [...new Set(e.groups.map(lane))].sort((a, b) => a - b)
      const first = lanes[0],
        last = lanes.at(-1),
        mid = (first + last) / 2
      const color = (i) =>
        i === 2.5
          ? '#c6a7e9'
          : i === 3 && e.groups.includes('Дикі') && !e.groups.includes('Вільні')
            ? '#bd895e'
            : colors[i] || '#edbc70'
      const gradient =
        'linear-gradient(90deg,' +
        lanes.map((i) => color(i) + ' ' + ((i - first) * 100) / (last - first || 1) + '%').join(',') +
        ')'
      const together = minor && previous && e.order !== undefined && previous.order + 1 === e.order
      const row = together ? previous.row : node('div', '', 'row ' + (minor ? 'story' : e.kind))
      function attachRow() {
        if (!together) {
          row.id = 'e' + e.id
          row.dataset.lanes = lanes.map((n) => (n === 2.5 ? 's' : Number.isInteger(n) ? n : '')).join('')
          const rails = e.rails || colors.map((c, i) => '--x:' + i + ';--c:' + color(i) + ';top:0;bottom:0')
          for (const style of chronicleRails(e, rails)) {
            const rail = node('i', '', 'rail')
            rail.style.cssText = style
            row.append(rail)
          }
          section.append(row)
        }
      }
      attachRow()

      previous = minor ? null : { row, order: e.order }
      function makeStory() {
        const box = node(minor ? 'dialog' : 'aside'),
          body = node('div', '', 'body')
        box.id = minor ? (e.id.startsWith('note') ? e.id : 'note' + e.id) : 'story' + e.id
        box.setAttribute('aria-label', e.title)
        const dot = node(minor ? 'button' : 'a', '', minor ? 'minor' : 'node')
        dot.setAttribute('aria-haspopup', 'dialog')
        dot.setAttribute('aria-label', (minor ? 'Історії Сектору · ' : '') + e.title)
        dot.style.cssText =
          '--x:' + mid + ';--c:' + (minor ? color(first) : first === last ? color(first) : '#edbc70')
        return { dot, box, body }
      }
      const { dot, box, body } = makeStory()

      buildMarker({ minor, dot, lanes, box, first, last, gradient, e, body, together, row, node, color })

      appendReadingCard({
        node,
        minor,
        lanes,
        first,
        last,
        color,
        e,
        colors,
        gradient,
        dot,
        lane,
        box,
        paragraphs,
        section
      })

      row.append(dot)
      document.body.append(box)

      appendStory({ between, caption, period, e, body, node, minor, paragraphs, link })
    }
    for (const e of items) {
      renderEvent(e)
    }
  }
}
