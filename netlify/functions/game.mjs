import { getStore } from '@netlify/blobs'
import { game } from '../../world/online.mjs'
export default async (request, context) =>
  game(
    request,
    getStore({ name: 'game-' + context.deploy.context, consistency: 'strong' }),
    context.ip,
  )
