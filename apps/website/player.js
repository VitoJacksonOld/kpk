function recordings(e, parts) {
  const prose = parts.filter((p) => p.tagName === 'P' || p.tagName === 'BLOCKQUOTE')
  if (prose.length) parts = prose
  let previous
  for (const [i, a] of (e.audio || []).entries()) {
    const deck = document.createElement('div')
    deck.className = 'deck'
    deck.innerHTML =
      '<button type="button"></button><div class="track"><div class="label"><div></div><time></time></div><div class="sound"><svg viewBox="0 0 416 32" preserveAspectRatio="none"></svg><input type="range" min="0" max="1000" value="0"></div></div><audio preload="none"></audio>'
    const q = (s) => deck.querySelector(s),
      player = q('audio'),
      btn = q('button'),
      slider = q('input'),
      time = q('time')
    q('.label div').textContent = a.title
    player.src = a.src
    slider.ariaLabel = 'Позиція · ' + a.title
    btn.ariaLabel = 'Слухати · ' + a.title
    const fmt = (n) => Math.floor(n / 60) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
    time.textContent = fmt(a.seconds)
    const bars = a.peaks.map((peak, n) => {
      const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'),
        height = 2 + 0.3 * peak
      for (const [key, val] of Object.entries({ x: n * 4, y: 16 - height / 2, width: 2.4, height }))
        r.setAttribute(key, val)
      q('svg').append(r)
      return r
    })
    function paint() {
      const fraction = player.currentTime / (player.duration || a.seconds)
      slider.value = 1000 * fraction
      time.textContent = fmt(player.currentTime || a.seconds)
      slider.setAttribute('aria-valuetext', fmt(player.currentTime) + ' з ' + fmt(a.seconds))
      bars.forEach((r, n) => (r.style.fill = n < 104 * fraction ? '#efb968' : '#777e70'))
    }
    paint()
    btn.onclick = () =>
      player.paused
        ? player.play().catch(() => {
            time.textContent = 'Помилка'
          })
        : player.pause()
    player.onplay = () => {
      document.querySelectorAll('.deck audio').forEach((o) => {
        if (o !== player) o.pause()
      })
      btn.classList.add('playing')
      btn.ariaLabel = 'Пауза · ' + a.title
    }
    player.onpause = () => {
      btn.classList.remove('playing')
      btn.ariaLabel = 'Слухати · ' + a.title
    }
    player.ontimeupdate = paint
    slider.oninput = () => {
      const value = slider.value / 1000
      if (player.readyState) player.currentTime = value * player.duration
      else {
        player.onloadedmetadata = () => {
          player.currentTime = value * player.duration
        }
        player.preload = 'metadata'
      }
    }
    const anchor = parts[i] || previous || parts.at(-1)
    if (anchor) anchor.after(deck)
    else continue
    previous = deck
    const box = deck.closest('aside,dialog')
    if (box)
      new MutationObserver(() => {
        if (!box.getClientRects().length) player.pause()
      }).observe(box, { attributes: true })
  }
}
