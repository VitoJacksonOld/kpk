const TAU = 2 * Math.PI
const scale = (point, factor) => point.map((v) => v * factor)
const add = (a, b) => a.map((v, i) => v + b[i])
const subtract = (a, b) => add(a, scale(b, -1))
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0)
const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x]
const unit = (p) => scale(p, 1 / (Math.hypot(...p) || 1))

function sphere(type) {
  const colors = { moon: [24, 74, 190], shine: [215, 200, 170], kolobok: [58, 141, 60] }
  const latitudes = 23
  const longitudes = 42
  const point = (lat, lon) => {
    const polar = (Math.PI * lat) / latitudes
    const azimuth = (TAU * lon) / longitudes
    const radial = type === 'moon' && (lat === 11 || lat === 12) ? 0.99 : 1
    return scale(
      [Math.sin(polar) * Math.cos(azimuth), Math.cos(polar), Math.sin(polar) * Math.sin(azimuth)],
      radial
    )
  }
  const faces = []
  for (let lat = 0; lat < latitudes; lat++) {
    for (let lon = 0; lon < longitudes; lon++) {
      const points = [point(lat, lon), point(lat + 1, lon), point(lat + 1, lon + 1), point(lat, lon + 1)]
      const uneven = Math.sin(98.1 * lat + 173.1 * lon)
      const pigment =
        type === 'moon' && lat === 11 ? 0.51 : 0.95 + uneven * (type === 'kolobok' ? 0.16 : 0.05)
      faces.push({
        points,
        color: scale(colors[type], pigment),
        normal: unit(points.reduce(add)),
        glossy: type !== 'kolobok'
      })
    }
  }
  return faces
}

function spikes() {
  const faces = []
  for (let i = 0; i < 75; i++) {
    const y = 1 - (2 * (i + 0.5)) / 75
    const angle = i * 2.39996
    const outward = [Math.sqrt(1 - y * y) * Math.cos(angle), y, Math.sqrt(1 - y * y) * Math.sin(angle)]
    const tangent = unit(cross(outward, [0, 1, 0]))
    const other = cross(tangent, outward)
    const tip = scale(outward, 1.27 + 0.21 * (0.5 + 0.5 * Math.sin(i * 31)))
    const ring = Array.from({ length: 5 }, (_, j) => {
      const azimuth = (j * TAU) / 5
      return add(
        scale(outward, 0.98),
        add(scale(tangent, 0.019 * Math.cos(azimuth)), scale(other, 0.019 * Math.sin(azimuth)))
      )
    })
    ring.forEach((point, j) => {
      const next = ring[(j + 1) % ring.length]
      const normal = unit(cross(subtract(tip, point), subtract(next, point)))
      faces.push({ points: [point, tip, next], color: [170, 157, 132], normal, glossy: true })
    })
  }
  return faces
}

export function mountModel(container, type, title) {
  const canvas = document.createElement('canvas')
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label', `Обертовий 3D-ескіз «${title}»`)
  canvas.setAttribute('aria-describedby', 'model-help')
  container.replaceChildren(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  const density = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(canvas.clientWidth * density)
  canvas.height = Math.round(canvas.clientHeight * density)
  const faces = sphere(type)
  if (type === 'kolobok') faces.push(...spikes())
  let yaw = -0.38
  let pitch = 0.35
  let pointer = null
  let queued = false

  function draw() {
    queued = false
    const { width, height } = canvas
    const sx = Math.sin(pitch),
      cx = Math.cos(pitch)
    const sy = Math.sin(yaw),
      cy = Math.cos(yaw)
    const radius = Math.min(width, height) * (type === 'kolobok' ? 0.3 : 0.35)
    const light = unit([-0.54, 0.76, 0.84])
    const shine = unit(add(light, [0, 0, 1]))
    function rotate([x, y, z]) {
      const a = x * cy + z * sy
      const b = z * cy - x * sy
      return [a, y * cx - b * sx, y * sx + b * cx]
    }
    const background = ctx.createRadialGradient(
      width * 0.5,
      height * 0.38,
      0,
      width * 0.5,
      height * 0.5,
      width * 0.65
    )
    background.addColorStop(0, '#39372a')
    background.addColorStop(1, '#10110c')
    ctx.fillStyle = background
    ctx.fillRect(0, 0, width, height)
    const visible = []
    for (const face of faces) {
      const normal = rotate(face.normal)
      if (normal[2] < -0.04) continue
      const points = face.points.map(rotate)
      const depth = points.reduce((acc, point) => acc + point[2], 0) / points.length
      const diffuse = 0.3 + 0.76 * Math.max(0, dot(light, normal))
      const highlight = face.glossy ? 116 * Math.max(0, dot(shine, normal)) ** 24 : 0
      const color = face.color.map((channel) => Math.round(Math.min(255, channel * diffuse + highlight)))
      visible.push({ points, depth, color })
    }
    visible.sort((a, b) => a.depth - b.depth)
    for (const { points, color } of visible) {
      ctx.beginPath()
      points.forEach(([x, y, z], index) => {
        const perspective = 4.7 / (4.7 - z)
        const px = width / 2 + x * radius * perspective
        const py = height / 2 - y * radius * perspective
        if (index === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      })
      ctx.closePath()
      ctx.fillStyle = ctx.strokeStyle = `rgb(${color.join(',')})`
      ctx.lineWidth = 1.15
      ctx.fill()
      ctx.stroke()
    }
  }

  function update(dx, dy) {
    yaw += dx
    pitch = Math.max(-1.45, Math.min(1.45, pitch + dy))
    if (!queued) {
      queued = true
      requestAnimationFrame(draw)
    }
  }
  canvas.addEventListener('pointerdown', (event) => {
    if (pointer !== null || event.button !== 0) return
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY }
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', (event) => {
    if (pointer?.id !== event.pointerId) return
    update((event.clientX - pointer.x) * 0.012, (event.clientY - pointer.y) * 0.012)
    pointer.x = event.clientX
    pointer.y = event.clientY
  })
  canvas.addEventListener('lostpointercapture', () => {
    pointer = null
  })
  canvas.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    update(
      (Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft')) * 0.18,
      (Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp')) * 0.18
    )
  })
  draw()
  canvas.focus()
}
