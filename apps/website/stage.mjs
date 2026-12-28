// @ts-check
import { gateway } from './cloudflare.mjs'

// Always require a verified owner session, including for static assets.
export default gateway(undefined, { ownerOnly: true })
