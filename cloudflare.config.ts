import { bindings, defineConfig, defineWorker, triggers } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "pervogorny-messenger",
    entrypoint: "./worker/index.ts",
    triggers: [triggers.scheduled({ schedule: "0 * * * *" }), triggers.scheduled({ schedule: "*/10 * * * *" }), triggers.scheduled({ schedule: "5 19 * * 7" }), triggers.scheduled({ schedule: "59 18 * * *" })],
    compatibilityDate: "2026-12-05",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      AI: bindings.ai({ dev: { remote: true } }),
      // Preserve the existing production secret bindings when uploading a test version.
      DATABASE_URL: bindings.secret(),
      NEON_AUTH_BASE_URL: bindings.secret(),
      NEON_AUTH_COOKIE_SECRET: bindings.secret(),
      TELEGRAM_BOT_TOKEN: bindings.secret(),
      MODERATOR_WEBHOOK_SECRET: bindings.secret(),
      COMPANY_DB: bindings.d1({ id: "db460f15-4bcb-4748-b39b-f0ed69543efd", name: "pervogorny-database" }),
      CLOUDINARY_CLOUD_NAME: bindings.secret(),
      CLOUDINARY_API_KEY: bindings.secret(),
      CLOUDINARY_API_SECRET: bindings.secret(),
    },
  }),
});
