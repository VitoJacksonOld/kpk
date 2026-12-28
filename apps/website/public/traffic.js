;(() => {
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return
  try {
    const storage = localStorage,
      choice = 'mars.metrics',
      key = 'mars.visit'
    const id = () => crypto.randomUUID()
    let page = location.pathname.replace(/^\/|\/$/g, '').replace(/\.html$/, '') || 'index'
    const query = new URLSearchParams(location.search)
    if (page === 'article' && /^new-\d{13}$/.test(query.get('id'))) page = query.get('id')
    if (page.startsWith('entry-')) page += '.html'
    if (
      !/^(?:about|(?:artifact-|event-)(?:new-|note)?\d+|index|encyclopedia|timeline|article|artifacts|rules|map|games|game-4|factions|new-\d{13}|entry-[a-z0-9-]{1,75}\.html)$/.test(
        page
      )
    )
      return
    const engines = {
      perplexity: 'perplexity.ai',
      gemini: 'gemini.google.com',
      copilot: 'copilot.microsoft.com'
    }
    function referrerSource(ref) {
      const host = ref.hostname
      for (const [key, domain] of Object.entries(engines))
        if (host === domain || host.endsWith('.' + domain)) return key
      if (host === 'chat.openai.com' || host === 'chatgpt.com' || host.endsWith('.chatgpt.com'))
        return 'chatgpt'
      if (host === 'claude.ai' || host.endsWith('.claude.ai') || host === 'claude.com') return 'claude'
      if (/(^|\.)(t\.me|telegram\.org|telegram\.me)$/.test(host)) return 'telegram'
      if (/(^|\.)google\.[a-z.]+$/.test(host)) return 'google'
      for (const x of ['facebook', 'instagram'])
        if (host === x + '.com' || host.endsWith('.' + x + '.com')) return x
      return 'other'
    }
    function source() {
      const ref = document.referrer ? new URL(document.referrer) : null
      const tag = query.get('utm_source')?.toLowerCase()
      if (['telegram', 'google', 'instagram', 'facebook'].includes(tag)) return tag
      if (['chatgpt', 'chatgpt.com', 'chat.openai.com'].includes(tag)) return 'chatgpt'
      if (['claude', 'claude.ai', 'claude.com'].includes(tag)) return 'claude'
      for (const [key, host] of Object.entries(engines)) if (tag === key || tag === host) return key
      if (tag === 'tg') return 'telegram'
      if (!ref || ref.origin === location.origin) return 'direct'
      return referrerSource(ref)
    }
    function track(type, k, landing = false) {
      try {
        if (storage.getItem(choice) === 'no') return
        const visit = JSON.parse(storage.getItem(key) || '{}'),
          now = Date.now()
        visit.browser ??= id()
        if (!visit.session || now - visit.time >= 1800000) {
          visit.session = id()
          visit.source = source()
        }
        visit.time = now
        storage.setItem(key, JSON.stringify(visit))
        const incoming =
          landing &&
          (!performance.getEntriesByType('navigation')[0] ||
            performance.getEntriesByType('navigation')[0].type === 'navigate')
            ? source()
            : null
        const referral = ['chatgpt', 'claude', ...Object.keys(engines)].includes(incoming)
          ? incoming
          : undefined
        fetch('/api/visit', {
          method: 'POST',
          referrerPolicy: 'no-referrer',
          keepalive: true,
          headers: { 'X-Mars': 'metrics', 'Content-Type': 'application/json' },
          body: JSON.stringify({
            referral,
            browser: visit.browser,
            session: visit.session,
            source: visit.source,
            device: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
            type,
            key: k
          })
        }).catch(() => {})
      } catch {}
    }
    const bar = document.createElement('div')
    bar.style.cssText =
      'position:fixed;bottom:12px;left:50%;transform:translateX(-50%);width:min(92vw,580px);box-sizing:border-box;padding:16px;background:#20241e;color:#f6efdf;border:1px solid #615841;z-index:9999;font:16px/1.45 var(--text);box-shadow:0 6px 30px #0006'
    const info = document.createElement('div')
    bar.append(info)
    bar.append(document.createElement('br'))
    for (const [label, value] of [
      ['Увімкнути', 'yes'],
      ['Вимкнути', 'no'],
      ['Закрити', null]
    ]) {
      const b = document.createElement('button')
      b.textContent = label
      b.style.cssText =
        'background:none;color:#ffbe57;border:0;padding:0;margin:8px 22px 0 0;font:600 16px var(--text);min-height:44px;cursor:pointer'
      b.dataset.value = value || ''
      b.onclick = () => {
        bar.remove()
        if (!value) return
        storage.setItem(choice, value)
        if (value === 'no') storage.removeItem(key)
        else track('page', page)
        update()
      }
      bar.append(b)
    }
    const settings = document.createElement('button')
    settings.textContent = 'Статистика відвідувань'
    settings.style.cssText =
      'display:block;margin:8px auto;background:none;border:none;color:#c4beae;cursor:pointer;font:14px var(--text);text-decoration:underline;min-height:44px'
    function update() {
      const enabled = storage.getItem(choice) !== 'no'
      settings.textContent = 'Статистика відвідувань · ' + (enabled ? 'увімкнено' : 'вимкнено')
      info.textContent =
        settings.textContent +
        '. Коли статистика працює, випадковий код у браузері допомагає рахувати відвідувачів і сеанси. Також враховуємо перегляди, відкриття подій, прослуховування, джерело переходу й тип пристрою.'
      for (const b of bar.querySelectorAll('button')) b.hidden = b.dataset.value === (enabled ? 'yes' : 'no')
    }
    settings.onclick = () => {
      update()
      document.body.append(bar)
    }
    document.body.append(settings)
    window.addEventListener('storage', update)
    update()
    track('page', page, true)
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) track('page', page)
    })
    window.marsOpen = (k) => {
      if (/^(story|note)(new-\d{13}|\d{1,3})$/.test(k)) track('event', k)
    }
    document.addEventListener(
      'play',
      (e) => {
        const a = e.target
        if (a.tagName !== 'AUDIO' || a.dataset.counted) return
        a.dataset.counted = '1'
        a.addEventListener('ended', () => delete a.dataset.counted, { once: true })
        const path = new URL(a.src).pathname
        if (/^\/media\/audio\/[a-f0-9-]{36}$/.test(path)) track('audio', path)
      },
      true
    )
  } catch {}
})()
