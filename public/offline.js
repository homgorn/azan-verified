// The offline page.
//
// Served by the service worker when a navigation fails and no cached copy exists, which
// happens on a first visit that happened to be offline. It has to do three things: say
// what happened, say what is still available, and give somewhere to go.
//
// It deliberately does not print prayer times. A cached month may be last month's, and
// printing it without saying so is the exact failure the site is built against — an
// authoritative-looking table of wrong numbers is worse than no table.

const CACHED_PAGES = [
  { path: '/en/', label: 'All countries and their accuracy figures' },
  { path: '/en/accuracy/', label: 'Accuracy, per country' },
  { path: '/en/blog/', label: 'Notes on how the times are calculated' },
  { path: '/en/kazakhstan/', label: 'Kazakhstan' },
  { path: '/en/uzbekistan/', label: 'Uzbekistan' },
  { path: '/en/kyrgyzstan/', label: 'Kyrgyzstan' },
  { path: '/en/tajikistan/', label: 'Tajikistan' },
  { path: '/en/russia/', label: 'Russia' }
]

const locale = (() => {
  // The locale the visitor last used, if the page recorded one. Read from a cookie
  // rather than from the path because the offline page is served for any path.
  const m = document.cookie.match(/(?:^|;\s*)azan_locale=([a-z]{2})/)
  return m ? m[1] : 'en'
})()

const withLocale = (p) => p.replace(/^\/en\//, `/${locale}/`)

document.documentElement.lang = locale
document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr'

const list = document.getElementById('available')
for (const page of CACHED_PAGES) {
  const li = document.createElement('li')
  const a = document.createElement('a')
  a.href = withLocale(page.path)
  a.textContent = page.label
  li.appendChild(a)
  list.appendChild(li)
}

document.getElementById('lang-label').textContent = locale === 'ar'
  ? 'اختر لغتك'
  : locale === 'ru'
    ? 'Выберите язык'
    : locale === 'tg'
      ? 'Забони худ худо'
      : locale === 'uz'
        ? 'Tilni tanlang'
        : 'Choose a language'

for (const a of document.querySelectorAll('[data-locale]')) {
  a.href = a.getAttribute('href').replace(/^\/[a-z]{2}\//, `/${a.dataset.locale}/`)
}
