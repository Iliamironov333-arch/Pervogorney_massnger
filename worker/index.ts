import handler from 'vinext/server/fetch-handler'
import { purgeExpiredCloudinaryMedia } from '../lib/cloudinary-cleanup'
import { recordAutomaticWorkdays } from '../lib/company-attendance'
import { finalizePreviousCompanyWeek } from '../lib/company-weekly-ranking'
import { purgeExpiredStories } from '../lib/stories-cleanup'
import { resetCompanyTokenDay } from '../lib/company-tokens'
import { expireOverdueCompanyTasks } from '../lib/company-tasks-cleanup'
import { deliverScheduledMessages } from '../lib/scheduled-messages'

export default {
  fetch(request: Request, env: any, ctx: any) {
    return handler.fetch(request, env, ctx)
  },

  async scheduled(controller: any, env: any) {
    if (controller.cron === '*/10 * * * *') {
      await deliverScheduledMessages(env)
      await expireOverdueCompanyTasks(env)
      await purgeExpiredStories(env)
      return
    }
    if (controller.cron === '5 19 * * 7') {
      await finalizePreviousCompanyWeek(env)
      return
    }
    if (controller.cron === '59 18 * * *') {
      await recordAutomaticWorkdays(env)
      await resetCompanyTokenDay(env)
    }
    await deliverScheduledMessages(env)
    await expireOverdueCompanyTasks(env)
    await purgeExpiredStories(env)
    await purgeExpiredCloudinaryMedia(env)
  },
}
