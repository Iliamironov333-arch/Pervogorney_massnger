import handler from 'vinext/server/fetch-handler'
import { purgeExpiredCloudinaryMedia } from '../lib/cloudinary-cleanup'

export default {
  fetch(request: Request, env: any, ctx: any) {
    return handler.fetch(request, env, ctx)
  },

  async scheduled(_controller: any, env: any) {
    await purgeExpiredCloudinaryMedia(env)
  },
}
