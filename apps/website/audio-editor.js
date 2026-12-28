function listAudio() {
  const box = $('recordings')
  box.hidden = !!current.artifact
  for (const a of box.querySelectorAll('audio')) a.pause()
  box.replaceChildren()
  if (box.hidden) return
  const items = current.audio
  function picker(index) {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.wav,.ogg,.ogx,.mp3,.m4a'
    input.onchange = async () => {
      const file = input.files[0]
      if (!file) return
      const main = document.querySelector('main')
      main.inert = true
      $('status').textContent = 'Обробка запису…'
      try {
        if (file.size > 64000000) throw Error('Максимальний розмір — 64 МБ')
        const ctx = new OfflineAudioContext(1, 1, 24000)
        const buf = await ctx.decodeAudioData(await file.arrayBuffer())
        if (buf.duration > 600) throw Error('Максимальна тривалість — 10 хвилин')
        const wav = new ArrayBuffer(44 + buf.length * 2),
          v = new DataView(wav)
        ;[
          0x46464952,
          wav.byteLength - 8,
          0x45564157,
          0x20746d66,
          16,
          65537,
          24000,
          48000,
          1048578,
          0x61746164,
          wav.byteLength - 44
        ].forEach((x, i) => v.setUint32(i * 4, x, true))
        const channels = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i))
        const peaks = Array(104).fill(0)
        for (let n = 0; n < buf.length; n++) {
          let sample = 0
          for (const ch of channels) sample += ch[n]
          sample = Math.max(-1, Math.min(1, sample / channels.length))
          v.setInt16(44 + 2 * n, Math.round(sample * 32767), true)
          const j = Math.floor((n * 104) / buf.length)
          peaks[j] = Math.max(peaks[j], Math.abs(sample))
        }
        const max = Math.max(0.001, ...peaks)
        const blob = new Blob([wav], { type: 'audio/wav' })
        const old = items[index]
        if (old?.blob) URL.revokeObjectURL(old.src)
        items[index] = {
          title: old?.title ?? file.name.replace(/\.[^.]+$/, '').slice(0, 120),
          seconds: Math.max(1, Math.round(buf.duration)),
          peaks: peaks.map((p) => Math.round((p / max) * 100)),
          blob,
          src: URL.createObjectURL(blob)
        }
        listAudio()
        change()
      } catch (err) {
        $('status').textContent =
          err.name === 'EncodingError' ? 'Браузер не прочитав запис. Спробуйте MP3 або WAV.' : err.message
      } finally {
        main.inert = false
      }
    }
    input.click()
  }
  function button(parent, label, fn, disabled = false) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = label
    b.onclick = fn
    b.disabled = disabled
    parent.append(b)
  }
  items.forEach((a, i) => {
    const row = document.createElement('div'),
      title = document.createElement('input'),
      player = document.createElement('audio')
    title.value = a.title
    title.maxLength = 120
    title.placeholder = 'Назва запису'
    title.ariaLabel = 'Назва запису ' + (i + 1)
    title.oninput = () => {
      a.title = title.value
      change()
    }
    player.controls = true
    player.src = a.src
    player.preload = 'metadata'
    player.style.cssText = 'width:100%;margin:8px 0'
    player.onplay = () =>
      box.querySelectorAll('audio').forEach((o) => {
        if (o !== player) o.pause()
      })
    row.append(title, player)
    const move = (j) => {
      items.splice(j, 0, items.splice(i, 1)[0])
      listAudio()
      change()
    }
    button(row, 'Вище', () => move(i - 1), !i)
    button(row, 'Нижче', () => move(i + 1), i === items.length - 1)
    button(row, 'Замінити', () => picker(i))
    button(row, 'Прибрати', () => {
      if (a.blob) URL.revokeObjectURL(a.src)
      items.splice(i, 1)
      listAudio()
      change()
    })
    box.append(row)
  })
  button(box, '+ Додати аудіо', () => picker(items.length), items.length >= 10)
}
async function uploadAudio(item) {
  if (!item.audio) return
  if (item.audio.some((a) => !a.title.trim())) throw Error('Вкажіть назву кожного запису')
  for (const a of item.audio)
    if (a.blob) {
      const r = await fetch('/api/audio', { method: 'POST', headers: { 'X-Mars': 'editor' }, body: a.blob })
      const result = await r.json()
      if (!r.ok) throw Error(result.message)
      URL.revokeObjectURL(a.src)
      a.src = result.src
      delete a.blob
      listAudio()
    }
}
