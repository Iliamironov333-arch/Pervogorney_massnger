import handler from 'vinext/server/fetch-handler'
import { purgeExpiredCloudinaryMedia } from '../lib/cloudinary-cleanup'
import { recordAutomaticWorkdays } from '../lib/company-attendance'\nimport { purgeExpiredStories } from '../lib/stories-cleanup'

export default {
  fetch(request: Request, env: any, ctx: any) {
    return handler.fetch(request, env, ctx)
  },

  async scheduled(controller: any, env: any) {
    if (controller.cron === '59 18 * * *') {
      await recordAutomaticWorkdays(env)
    }
    await purgeExpiredStories(env)\n    await purgeExpiredCloudinaryMedia(env)
  },
}
