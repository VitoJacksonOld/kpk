const get = (id) => document.getElementById(id)
if (get('map-dialog')) {
  const mapDialog = get('map-dialog')
  const mapScroll = get('map-scroll')
  const mapDetail = get('map-detail')
  let zoom = 1
  function setZoom(value) {
    const prior = zoom
    const width = mapScroll.clientWidth
    const height = mapScroll.clientHeight
    const centerX = (mapScroll.scrollLeft + width / 2) / prior
    const centerY = (mapScroll.scrollTop + height / 2) / prior
    zoom = Math.min(4, Math.max(1, value))
    mapDetail.style.width = `${Math.round(width * zoom)}px`
    mapScroll.scrollTo(Math.max(0, centerX * zoom - width / 2), Math.max(0, centerY * zoom - height / 2))
    get('zoom-out').disabled = zoom <= 1
    get('zoom-in').disabled = zoom >= 4
  }
  function openMap() {
    if (!mapDetail.hasAttribute('src')) mapDetail.src = './assets/sector-map-full.webp'
    mapDialog.showModal()
    setZoom(1)
    mapScroll.scrollTo(0, 0)
  }
  get('open-map').addEventListener('click', openMap)
  get('map-image-button').addEventListener('click', openMap)
  get('zoom-out').addEventListener('click', () => setZoom(zoom / 1.45))
  get('zoom-in').addEventListener('click', () => setZoom(zoom * 1.45))
  window.addEventListener('resize', () => {
    if (mapDialog.open) setZoom(zoom)
  })
}
if (get('artifact-dialog'))
  window.marsContent.then(({ live }) => {
    const items = Object.values(live)
      .filter((e) => e.artifact)
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    const grid = get('artifact-grid')
    const artifactNames = items.map((e) => e.title)
    const modelTypes = new Map(items.flatMap((e, i) => (e.model ? [[i, e.model]] : [])))
    const itemDialog = get('artifact-dialog')
    const photo = get('artifact-photo')
    const modelView = get('model-view')
    const openModel = get('open-model')
    const backPhoto = get('back-photo')
    const modelHelp = get('model-help')
    let selectedItem = null
    let modelRequest = 0
    const itemSource = (index) => items[index].photo || items[index].img || '/assets/anomaly.webp'
    const normalize = (value) =>
      value
        .toLocaleLowerCase('uk')
        .replace(/[‘’ʼ']/g, '')
        .trim()

    function showPhoto() {
      ++modelRequest
      photo.hidden = false
      modelView.hidden = true
      modelView.replaceChildren()
      openModel.hidden = !modelTypes.has(selectedItem)
      openModel.disabled = false
      openModel.textContent = 'Переглянути 3D-ескіз'
      backPhoto.hidden = true
      modelHelp.hidden = true
    }

    function showItem(index) {
      selectedItem = index
      get('artifact-title').textContent = artifactNames[index]
      const e = items[index]
      document.getElementById('details-cms')?.remove()
      const info = document.createElement('div')
      info.id = 'details-cms'
      info.style.whiteSpace = 'pre-line'
      info.append(...renderBody(e), e.properties || '')
      const detail = document.createElement('a')
      detail.href = '/artifact-' + e.id.replace(/^artifact-/, '')
      detail.textContent = 'Сторінка артефакту'
      info.append(document.createElement('br'), detail)
      for (const id of e.links || []) {
        const a = document.createElement('a')
        a.href = id.startsWith('new-') ? 'article.html?id=' + id : id
        a.textContent = live[id].title
        info.append(document.createElement('br'), a)
      }
      photo.after(info)
      photo.src = itemSource(index)
      photo.alt = artifactNames[index]
      showPhoto()
      itemDialog.showModal()
    }

    // Keep the server-rendered images alive while attaching dialog controls.
    const existing = new Map(
      Array.from(grid.children, (li) => [li.firstElementChild.getAttribute('href'), li])
    )
    const cards = items.map((item, index) => {
      const href = '/artifact-' + item.id.replace(/^artifact-/, '')
      const card = existing.get(href) || document.createElement('li')
      if (!card.firstElementChild) {
        const link = document.createElement('a')
        link.href = href
        const image = new Image(490, 350)
        image.alt = ''
        image.loading = 'lazy'
        image.decoding = 'async'
        link.append(image, document.createElement('span'))
        card.append(link)
      }
      const link = card.firstElementChild,
        image = link.querySelector('img')
      if (image.getAttribute('src') !== itemSource(index)) image.src = itemSource(index)
      link.querySelector('span').textContent = item.title
      link.setAttribute('aria-haspopup', 'dialog')
      link.addEventListener('click', (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return
        event.preventDefault()
        showItem(index)
      })
      return card
    })
    if (!items.length && grid.children.length) return
    if (grid.children.length !== cards.length || cards.some((card, i) => grid.children[i] !== card))
      grid.replaceChildren(...cards)

    function openLinkedArtifact() {
      const i = items.findIndex((e) => e.id === location.hash.slice(1))
      if (i >= 0) showItem(i)
    }
    window.addEventListener('hashchange', openLinkedArtifact)
    openLinkedArtifact()
    function filterArtifacts() {
      const query = normalize(get('artifact-search').value)
      let shown = 0
      cards.forEach((card, index) => {
        const matches = normalize(artifactNames[index]).includes(query)
        card.hidden = !matches
        if (matches) ++shown
      })
      get('artifact-count').textContent = shown ? `${shown} з ${cards.length}` : 'Збігів немає'
    }
    get('artifact-search').addEventListener('input', filterArtifacts)
    filterArtifacts()

    openModel.addEventListener('click', async () => {
      const request = ++modelRequest
      openModel.disabled = true
      try {
        const { mountModel } = await import('./artifact-model.js')
        if (request !== modelRequest || !itemDialog.open) return
        photo.hidden = true
        modelView.hidden = false
        openModel.hidden = true
        backPhoto.hidden = false
        modelHelp.hidden = false
        mountModel(modelView, modelTypes.get(selectedItem), artifactNames[selectedItem])
      } catch {
        if (request !== modelRequest) return
        showPhoto()
        openModel.textContent = '3D недоступний · повторити'
        openModel.focus()
      }
    })
    backPhoto.addEventListener('click', () => {
      showPhoto()
      openModel.focus()
    })
    itemDialog.addEventListener('close', showPhoto)
  })
if (get('radio-audio')) {
  function setupRadioSpectrum(audio, canvas) {
    const BrowserAudioContext = window.AudioContext || window.webkitAudioContext
    const drawing = canvas.getContext('2d')
    if (!BrowserAudioContext || !drawing) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const barCount = 36
    const barSpacing = canvas.width / barCount
    const barWidth = barSpacing * 0.34
    let audioContext
    let analyser
    let frequencyData
    let bandEdges
    let frame = 0

    canvas.hidden = false
    drawing.fillStyle = getComputedStyle(canvas).color

    function draw(active) {
      if (active) analyser.getByteFrequencyData(frequencyData)
      drawing.clearRect(0, 0, canvas.width, canvas.height)
      drawing.globalAlpha = active ? 0.9 : 0.35
      for (let bar = 0; bar < barCount; bar++) {
        let peak = 0
        if (active) {
          for (let bin = bandEdges[bar]; bin < bandEdges[bar + 1]; bin++) {
            peak = Math.max(peak, frequencyData[bin])
          }
        }
        const height = Math.max(3, (peak / 255) * canvas.height)
        drawing.fillRect(
          bar * barSpacing + (barSpacing - barWidth) / 2,
          canvas.height - height,
          barWidth,
          height
        )
      }
    }

    function animate() {
      draw(!audio.muted && audio.volume > 0)
      frame = requestAnimationFrame(animate)
    }

    function stop() {
      cancelAnimationFrame(frame)
      frame = 0
      draw(false)
    }

    async function start() {
      if (frame || reducedMotion.matches) return
      try {
        audioContext ??= new BrowserAudioContext()
        if (audioContext.state !== 'running') await audioContext.resume()
        if (frame || audio.paused || audio.ended || audio.error || reducedMotion.matches) return

        if (!analyser) {
          const spectrumAnalyser = audioContext.createAnalyser()
          spectrumAnalyser.fftSize = 4096
          spectrumAnalyser.minDecibels = -85
          spectrumAnalyser.maxDecibels = -24
          frequencyData = new Uint8Array(spectrumAnalyser.frequencyBinCount)

          // Use logarithmic bands so that speech frequencies get enough room.
          const lowHz = 80
          const highHz = Math.min(10000, audioContext.sampleRate / 2)
          const binsPerHz = spectrumAnalyser.fftSize / audioContext.sampleRate
          bandEdges = Array.from({ length: barCount + 1 }, (_, band) =>
            Math.round(lowHz * (highHz / lowHz) ** (band / barCount) * binsPerHz)
          )
          spectrumAnalyser.connect(audioContext.destination)
          audioContext.createMediaElementSource(audio).connect(spectrumAnalyser)
          analyser = spectrumAnalyser
        }
        canvas.hidden = false
        animate()
      } catch {
        canvas.hidden = true
      }
    }

    draw(false)
    audio.addEventListener('play', start)
    audio.addEventListener('pause', stop)
    audio.addEventListener('ended', stop)
    audio.addEventListener('error', stop)
    reducedMotion.addEventListener('change', () => {
      if (reducedMotion.matches) stop()
      else if (!audio.paused && !audio.ended) start()
    })
  }

  function setupRadioPlayer(audio, button, errorMessage) {
    function updateButton() {
      const playing = !audio.paused && !audio.ended && !audio.error
      button.classList.toggle('is-playing', playing)
      button.setAttribute('aria-label', playing ? 'Призупинити ефір' : 'Відтворити ефір')
    }

    button.addEventListener('click', async () => {
      if (audio.error) audio.load()
      if (!audio.paused && !audio.ended) {
        audio.pause()
        return
      }
      errorMessage.hidden = true
      try {
        await audio.play()
      } catch (error) {
        if (error.name !== 'AbortError') errorMessage.hidden = false
        updateButton()
      }
    })
    for (const event of ['play', 'pause', 'ended']) {
      audio.addEventListener(event, updateButton)
    }
    audio.addEventListener('error', () => {
      errorMessage.hidden = false
      updateButton()
    })
    updateButton()
    audio.controls = false
    audio.hidden = true
    button.hidden = false
  }

  const radioAudio = get('radio-audio')
  setupRadioPlayer(radioAudio, get('radio-toggle'), get('radio-error'))
  setupRadioSpectrum(radioAudio, get('radio-spectrum'))

  function setupCoverMotion(video, button) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let inView = false
    let pausedByVisitor = false
    video.muted = true

    function syncButton() {
      const playing = !video.paused
      button.classList.toggle('is-playing', playing)
      button.setAttribute(
        'aria-label',
        playing ? 'Призупинити анімацію обкладинки' : 'Відтворити анімацію обкладинки'
      )
    }

    function updatePlayback() {
      if (!inView || pausedByVisitor || reducedMotion.matches) {
        video.pause()
        return
      }
      if (!video.getAttribute('src')) video.src = video.dataset.src
      video.play().catch((error) => {
        if (error.name === 'NotAllowedError' && inView && !reducedMotion.matches) button.hidden = false
      })
    }

    video.addEventListener('playing', () => {
      if (video.paused || reducedMotion.matches) return
      video.hidden = false
      button.hidden = false
      syncButton()
    })
    video.addEventListener('pause', syncButton)
    video.addEventListener('error', () => {
      video.hidden = true
      button.hidden = true
    })
    button.addEventListener('click', () => {
      pausedByVisitor = !video.paused
      updatePlayback()
    })
    reducedMotion.addEventListener('change', updatePlayback)

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(
        ([entry]) => {
          inView = entry.intersectionRatio >= 0.15
          updatePlayback()
        },
        { threshold: 0.15 }
      ).observe(video.parentElement)
    } else {
      inView = true
      updatePlayback()
    }
  }

  setupCoverMotion(get('cover-loop'), get('cover-toggle'))
}

{
  const picker = document.querySelector('.base-picker')
  if (picker) {
    const info = document.querySelector('.base-info')
    for (const link of [...picker.children]) {
      const button = document.createElement('button')
      button.type = 'button'
      button.style.cssText = link.style.cssText
      button.textContent = link.textContent
      button.setAttribute('aria-pressed', 'false')
      const panel = document.createElement('div')
      panel.style.cssText = link.style.cssText
      const signal = document.createElement('b')
      signal.textContent = link.textContent + ' / ' + link.dataset.base
      const voice = document.createElement('blockquote')
      const line = link.dataset.line
      voice.textContent = '«' + line + (/[?!]$/.test(line) ? ' ' : '. ') + link.dataset.reply + '»'
      const story = document.createElement('p')
      story.textContent = link.dataset.story
      const historyLink = document.createElement('a')
      historyLink.href = link.pathname
      historyLink.textContent = 'Історія фракції'
      link.textContent = 'Дрескод'
      panel.append(signal, voice, story, historyLink, link.cloneNode(true))
      info.append(panel)
      button.onclick = () => {
        for (const other of picker.children) other.setAttribute('aria-pressed', String(other === button))
        for (const other of info.children) other.inert = other !== panel
      }
      link.replaceWith(button)
    }
    picker.firstElementChild.click()
  }
}
