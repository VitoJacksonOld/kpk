// @ts-check
// The www alias has no application bindings or independent login flow.
export default {
  /** @param {Request} request */
  fetch(request) {
    const url = new URL(request.url)
    if (url.hostname !== 'www.mars.kyiv.ua') return new Response(null, { status: 404 })
    if (!['GET', 'HEAD'].includes(request.method))
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })
    url.protocol = 'https:'
    url.host = 'mars.kyiv.ua'
    url.port = ''
    return new Response(null, { status: 302, headers: { Location: url.href, 'Cache-Control': 'no-store' } })
  }
}
