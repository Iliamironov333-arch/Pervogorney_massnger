import handler from 'vinext/server/fetch-handler'
import { purgeExpiredCloudinaryMedia } from '../lib/cloudinary-cleanup'
import { recordAutomaticWorkdays } from '../lib/company-attendance'
import { purgeExpiredStories } from '../lib/stories-cleanup'

export default {
  fetch(request: Request, env: any, ctx: any) {
    return handler.fetch(request, env, ctx)
  },

  async scheduled(controller: any, env: any) {
    if (controller.cron === '59 18 * * *') {
      await recordAutomaticWorkdays(env)
    }
    // Stories expire exactly 24 hours after publication; the hourly trigger removes old rows.\n    await purgeExpiredStories(env)
    await purgeExpiredCloudinaryMedia(env)
  },
}
