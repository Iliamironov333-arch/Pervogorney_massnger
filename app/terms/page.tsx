import Link from 'next/link'

export default function TermsPage() {
  return (
    <main className="min-h-dvh bg-background px-4 py-8 text-foreground">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-cover bg-center" style={{ backgroundImage: 'var(--wallpaper)' }} />
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10" style={{ background: 'var(--wallpaper-tint)' }} />
      <article className="glass-strong glass-sheen mx-auto max-w-3xl rounded-[2rem] p-6 sm:p-10">
        <Link href="/" className="inline-flex rounded-full px-3 py-2 text-sm text-primary transition hover:bg-primary/10">← Вернуться в мессенджер</Link>
        <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-primary">Первогорный · официальный документ</p>
        <h1 className="mt-2 font-display text-3xl font-bold">Правила использования</h1>
        <p className="mt-2 text-sm text-muted-foreground">Редакция от 6 декабря 2026 года</p>
        <div className="mt-8 space-y-6 text-sm leading-relaxed">
          <section><h2 className="text-lg font-bold">1. Общие положения</h2><p className="mt-2">Настоящие Правила определяют порядок использования мессенджера «Первогорный», его чатов, групп, каналов, профилей и дополнительных функций. Используя сервис, пользователь подтверждает, что ознакомился с Правилами.</p></section>
          <section><h2 className="text-lg font-bold">2. Учётная запись</h2><p className="mt-2">Пользователь обязан сохранять конфиденциальность данных доступа, указывать достоверную информацию и не передавать свою учётную запись другим лицам. Действия, совершённые через аккаунт, считаются действиями его владельца, пока не установлено обратное.</p></section>
          <section><h2 className="text-lg font-bold">3. Общение и публикации</h2><p className="mt-2">Запрещены угрозы, травля, оскорбления, преследование, спам, мошенничество, публикация чужих персональных данных без разрешения, распространение вредоносных файлов и материалы, нарушающие права других лиц.</p></section>
          <section><h2 className="text-lg font-bold">4. Группы и каналы</h2><p className="mt-2">Создатель группы или канала отвечает за назначение участников и настройку доступов. Участники обязаны соблюдать установленные владельцем правила и не обходить ограничения доступа.</p></section>
          <section><h2 className="text-lg font-bold">5. Профиль и приватность</h2><p className="mt-2">Пользователь самостоятельно управляет видимостью доступных полей профиля в настройках приватности. Перед публикацией номера телефона, фотографии или иных контактных данных следует убедиться, что пользователь согласен сделать их доступными выбранной аудитории.</p></section>
          <section><h2 className="text-lg font-bold">6. Безопасность</h2><p className="mt-2">Нельзя пытаться получить несанкционированный доступ к чужим аккаунтам, чатам, данным или административным функциям, вмешиваться в работу сервиса либо использовать ошибки системы для получения преимуществ.</p></section>
          <section><h2 className="text-lg font-bold">7. Обращения и модерация</h2><p className="mt-2">О проблемах можно сообщить через раздел «Поддержка». Владелец сервиса рассматривает обращения и вправе ограничить доступ к функциям при нарушении настоящих Правил.</p></section>
          <section><h2 className="text-lg font-bold">8. Данные и доступность</h2><p className="mt-2">Сервис использует технические средства для хранения сообщений и настроек. Пользователь понимает, что технические работы и сбои могут временно ограничивать доступность отдельных функций. Порядок обработки данных описан в <Link href="/privacy" className="text-primary underline">Политике конфиденциальности</Link>.</p></section>
          <section><h2 className="text-lg font-bold">9. Изменение Правил</h2><p className="mt-2">Актуальная редакция публикуется в мессенджере. Продолжение использования сервиса после публикации обновлённой редакции означает согласие с ней.</p></section>
        </div>
      </article>
    </main>
  )
}
