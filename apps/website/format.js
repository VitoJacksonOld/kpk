// @ts-check
// Text stays searchable. Each run stores its length and two emphasis bits.
function formattedLines(e) {
  const lines = e.format ? e.body.split('\n') : e.body.split(/\r?\n/).filter(Boolean)
  return (lines.length ? lines : ['']).map((text, i) => {
    const [tag, runs] = e.format?.[i] || ['p', [[text.length, 0]]]
    let offset = 0
    return {
      text,
      tag,
      segments: runs.map(([length, style]) => {
        const start = offset
        offset += length
        return { start, end: offset, style }
      })
    }
  })
}
function renderBody(e, makeLink, doc = document) {
  const lines = formattedLines(e)
  for (const line of lines) line.links = []
  if (makeLink)
    for (const [id, label] of e.inline || []) {
      if (!label) continue
      for (const line of lines) {
        let start = line.text.indexOf(label)
        while (start >= 0 && line.links.some((a) => start < a.end && start + label.length > a.start))
          start = line.text.indexOf(label, start + 1)
        if (start < 0) continue
        const a = makeLink(id)
        if (a) {
          a.replaceChildren()
          line.links.push({ start, end: start + label.length, a })
        }
        break
      }
    }
  return lines
    .filter((l) => l.text)
    .map(({ tag, text, segments, links }) => {
      const block = doc.createElement(tag)
      if (tag !== 'p') block.className = 'mars-' + tag
      const boundaries = links.flatMap((l) => [l.start, l.end]).sort((a, b) => a - b)
      for (const { start, end, style } of segments) {
        let left = start
        for (const right of [...boundaries.filter((n) => n > start && n < end), end]) {
          if (left === right) continue
          const link = links.find((l) => left >= l.start && left < l.end)?.a
          if (link && !link.parentNode) block.append(link)
          let container = link || block
          for (const [bit, name] of /** @type {const} */ ([
            [1, 'strong'],
            [2, 'em']
          ]))
            if (style & bit) {
              const el = doc.createElement(name)
              container.append(el)
              container = el
            }
          container.append(text.slice(left, right))
          left = right
        }
      }
      return block
    })
}
