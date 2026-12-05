import handler from 'vinext/server/fetch-handler'
import { purgeExpiredCloudinaryMedia } from '../lib/cloudinary-cleanup'

interface Env {
  CLOUDINARY_CLOUD_NAME?: string
  CLOUDINARY_API_KEY?: string
  CLOUDINARY_API_SECRET?: string
}

export default {
  fetch(request: Request, env: Env, ctx: any) {
    return handler.fetch(request, env, ctx)
  },

  async scheduled(_controller: any, env: Env) {
    await purgeExpiredCloudinaryMedia(env)
  },
}
