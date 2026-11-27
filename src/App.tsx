import { useEffect, useMemo, useState } from 'react'
import {
  AppleLogo,
  ArrowsClockwise,
  CalendarBlank,
  CheckCircle,
  Cloud,
  CreditCard,
  DeviceMobile,
  Drop,
  Barbell,
  Globe,
  House,
  Lightning,
  Play,
  Plus,
  Receipt,
  SpotifyLogo,
  Television,
  Trash,
  Wallet,
  WarningCircle,
  WifiHigh,
  X,
} from '@phosphor-icons/react'
import { detectLang, useDict, type Lang } from './i18n'

/* ------------------------------------------------------------------ */
/* Demo data (names of services are demo content, not UI strings)     */
/* ------------------------------------------------------------------ */

type Category = 'streaming' | 'utilities' | 'housing' | 'fitness' | 'other'

interface Autopay {
  id: string
  name: string
  category: Category
  amount: number
  day: number // day of the month the charge lands
  icon: string
  color: string
}

const AUTOPAYS: Autopay[] = [
  { id: 'netflix', name: 'Netflix', category: 'streaming', amount: 15.49, day: 3, icon: 'tv', color: '#E50914' },
  { id: 'spotify', name: 'Spotify', category: 'streaming', amount: 11.99, day: 7, icon: 'spotify', color: '#1DB954' },
  { id: 'apple-music', name: 'Apple Music', category: 'streaming', amount: 10.99, day: 12, icon: 'apple', color: '#FA57C1' },
  { id: 'rent', name: 'Rent — Maple Apartments', category: 'housing', amount: 1250, day: 1, icon: 'house', color: '#4F46E5' },
  { id: 'electricity', name: 'Electricity', category: 'utilities', amount: 84.2, day: 15, icon: 'bolt', color: '#F59E0B' },
  { id: 'internet', name: 'Internet — Fiber 500', category: 'utilities', amount: 59.99, day: 20, icon: 'wifi', color: '#0EA5E9' },
  { id: 'phone', name: 'Mobile Plan', category: 'utilities', amount: 45, day: 9, icon: 'phone', color: '#8B5CF6' },
  { id: 'water', name: 'Water', category: 'utilities', amount: 32.5, day: 25, icon: 'drop', color: '#06B6D4' },
  { id: 'gym', name: 'Gym — FitZone', category: 'fitness', amount: 39, day: 5, icon: 'gym', color: '#10B981' },
  { id: 'cloud', name: 'Cloud Storage 2 TB', category: 'other', amount: 9.99, day: 18, icon: 'cloud', color: '#64748B' },
]

interface CardItem {
  id: string
  brand: string
  last4: string
  holder: string
  expiry: string
}

const DEFAULT_CARDS: CardItem[] = [
  { id: 'visa-4242', brand: 'Visa', last4: '4242', holder: 'Alex Morgan', expiry: '08/28' },
  { id: 'mc-5555', brand: 'Mastercard', last4: '5555', holder: 'Alex Morgan', expiry: '03/27' },
  { id: 'amex-1005', brand: 'Amex', last4: '1005', holder: 'Alex Morgan', expiry: '11/26' },
]

interface HistoryItem {
  id: string
  serviceId: string
  daysAgo: number
  amount: number
  status: 'paid' | 'failed'
  cardId: string
}

const DEFAULT_HISTORY: HistoryItem[] = [
  { id: 'h1', serviceId: 'rent', daysAgo: 0, amount: 1250, status: 'paid', cardId: 'visa-4242' },
  { id: 'h2', serviceId: 'netflix', daysAgo: 2, amount: 15.49, status: 'paid', cardId: 'visa-4242' },
  { id: 'h3', serviceId: 'gym', daysAgo: 3, amount: 39, status: 'failed', cardId: 'mc-5555' },
  { id: 'h4', serviceId: 'electricity', daysAgo: 5, amount: 84.2, status: 'paid', cardId: 'visa-4242' },
  { id: 'h5', serviceId: 'spotify', daysAgo: 8, amount: 11.99, status: 'paid', cardId: 'amex-1005' },
  { id: 'h6', serviceId: 'internet', daysAgo: 12, amount: 59.99, status: 'paid', cardId: 'visa-4242' },
]

const STORE_KEY = 'autopay-state-v1'

interface Persisted {
  enabled: Record<string, boolean>
  cards: CardItem[]
  defaultCardId: string
  history: HistoryItem[]
}

function defaultPersisted(): Persisted {
  return {
    enabled: Object.fromEntries(AUTOPAYS.map((a) => [a.id, true])),
    cards: DEFAULT_CARDS,
    defaultCardId: 'visa-4242',
    history: DEFAULT_HISTORY,
  }
}

function loadPersisted(): Persisted {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (!raw) return defaultPersisted()
    const parsed = JSON.parse(raw) as Partial<Persisted>
    const base = defaultPersisted()
    return {
      enabled: { ...base.enabled, ...(parsed.enabled ?? {}) },
      cards: parsed.cards && parsed.cards.length > 0 ? parsed.cards : base.cards,
      defaultCardId: parsed.defaultCardId ?? base.defaultCardId,
      history: parsed.history ?? base.history,
    }
  } catch {
    return defaultPersisted()
  }
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function nextChargeDate(day: number, from: Date): Date {
  const d = new Date(from.getFullYear(), from.getMonth(), day)
  if (d.getTime() < startOfDay(from).getTime()) {
    return new Date(from.getFullYear(), from.getMonth() + 1, day)
  }
  return d
}

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86400000)
}

function detectBrand(number: string): string {
  if (/^4/.test(number)) return 'Visa'
  if (/^5[1-5]/.test(number)) return 'Mastercard'
  if (/^3[47]/.test(number)) return 'Amex'
  return 'Card'
}

const ICONS: Record<string, typeof Television> = {
  tv: Television,
  spotify: SpotifyLogo,
  apple: AppleLogo,
  house: House,
  bolt: Lightning,
  wifi: WifiHigh,
  phone: DeviceMobile,
  drop: Drop,
  gym: Barbell,
  cloud: Cloud,
}

/* ------------------------------------------------------------------ */
/* App                                                                 */
/* ------------------------------------------------------------------ */

export default function App() {
  const [lang, setLang] = useState<Lang>(() => detectLang())
  const { t } = useDict(lang)
  const [state, setState] = useState<Persisted>(() => loadPersisted())
  const [catFilter, setCatFilter] = useState<'all' | Category>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all')
  const [showAddCard, setShowAddCard] = useState(false)
  const [toast, setToast] = useState('')
  const [form, setForm] = useState({ holder: '', number: '', expiry: '', cvc: '' })
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})

  const today = useMemo(() => new Date(), [])
  const dir = lang === 'ar' ? 'rtl' : 'ltr'

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
  }, [lang, dir])

  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state))
    } catch {
      // storage unavailable — demo keeps working in memory
    }
  }, [state])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(''), 3200)
    return () => window.clearTimeout(id)
  }, [toast])

  const money = (n: number) =>
    new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(n)

  const fmtDate = (d: Date) =>
    new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }).format(d)

  const fmtFullDate = (d: Date) =>
    new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d)

  const toggleLang = () => {
    const next: Lang = lang === 'en' ? 'ar' : 'en'
    setLang(next)
    try {
      localStorage.setItem('autopay-lang', next)
    } catch {
      // ignore
    }
  }

  const toggleAutopay = (id: string) =>
    setState((s) => ({ ...s, enabled: { ...s.enabled, [id]: !s.enabled[id] } }))

  const resetDemo = () => {
    setState(defaultPersisted())
    setToast(t('toast.reset'))
  }

  /* Derived data */
  const enabledAutopays = AUTOPAYS.filter((a) => state.enabled[a.id])
  const monthlyTotal = enabledAutopays.reduce((sum, a) => sum + a.amount, 0)
  const failedCount = state.history.filter((h) => h.status === 'failed').length

  const upcoming = enabledAutopays
    .map((a) => ({ autopay: a, date: nextChargeDate(a.day, today) }))
    .filter(({ date }) => daysBetween(today, date) <= 14)
    .sort((x, y) => x.date.getTime() - y.date.getTime())

  const dueThisWeek = upcoming
    .filter(({ date }) => daysBetween(today, date) <= 7)
    .reduce((sum, { autopay }) => sum + autopay.amount, 0)

  const filteredAutopays = AUTOPAYS.filter((a) => {
    if (catFilter !== 'all' && a.category !== catFilter) return false
    if (statusFilter === 'active' && !state.enabled[a.id]) return false
    if (statusFilter === 'paused' && state.enabled[a.id]) return false
    return true
  })

  const serviceById = (id: string) => AUTOPAYS.find((a) => a.id === id)
  const cardById = (id: string) => state.cards.find((c) => c.id === id)

  const retryPayment = (id: string) => {
    setState((s) => ({
      ...s,
      history: s.history.map((h) => (h.id === id ? { ...h, status: 'paid' as const } : h)),
    }))
    setToast(t('toast.retried'))
  }

  const deleteCard = (id: string) => {
    setState((s) => {
      const cards = s.cards.filter((c) => c.id !== id)
      return {
        ...s,
        cards,
        defaultCardId: s.defaultCardId === id ? (cards[0]?.id ?? '') : s.defaultCardId,
      }
    })
    setToast(t('toast.cardDeleted'))
  }

  const validateCard = () => {
    const errors: Record<string, string> = {}
    const digits = form.number.replace(/\D/g, '')
    if (!form.holder.trim()) errors.holder = t('methods.errors.name')
    if (digits.length !== 16) errors.number = t('methods.errors.number')
    const m = form.expiry.match(/^(\d{2})\/(\d{2})$/)
    if (!m) {
      errors.expiry = t('methods.errors.expiry')
    } else {
      const month = Number(m[1])
      const year = 2000 + Number(m[2])
      const end = new Date(year, month, 0, 23, 59, 59)
      if (month < 1 || month > 12 || end.getTime() < today.getTime()) {
        errors.expiry = t('methods.errors.expiry')
      }
    }
    if (!/^\d{3,4}$/.test(form.cvc.trim())) errors.cvc = t('methods.errors.cvc')
    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const submitCard = () => {
    if (!validateCard()) return
    const digits = form.number.replace(/\D/g, '')
    const newCard: CardItem = {
      id: `card-${Date.now()}`,
      brand: detectBrand(digits),
      last4: digits.slice(-4),
      holder: form.holder.trim(),
      expiry: form.expiry,
    }
    setState((s) => ({
      ...s,
      cards: [...s.cards, newCard],
      defaultCardId: s.cards.length === 0 ? newCard.id : s.defaultCardId,
    }))
    setForm({ holder: '', number: '', expiry: '', cvc: '' })
    setFormErrors({})
    setShowAddCard(false)
    setToast(t('toast.cardAdded'))
  }

  const formatCardNumberInput = (value: string) =>
    value
      .replace(/\D/g, '')
      .slice(0, 16)
      .replace(/(\d{4})(?=\d)/g, '$1 ')

  const formatExpiryInput = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 4)
    if (digits.length <= 2) return digits
    return `${digits.slice(0, 2)}/${digits.slice(2)}`
  }

  const categories: Array<'all' | Category> = ['all', 'streaming', 'utilities', 'housing', 'fitness', 'other']
  const statuses: Array<'all' | 'active' | 'paused'> = ['all', 'active', 'paused']

  const relativeLabel = (date: Date) => {
    const diff = daysBetween(today, date)
    if (diff === 0) return t('timeline.today')
    if (diff === 1) return t('timeline.tomorrow')
    return t('timeline.inDays').replace('{n}', String(diff))
  }

  return (
    <div dir={dir} className="min-h-screen bg-slate-100 text-slate-900">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
              <ArrowsClockwise size={24} weight="bold" />
            </div>
            <div>
              <p className="text-lg font-extrabold leading-tight">{t('app.name')}</p>
              <p className="text-xs font-medium text-slate-500">{t('app.tagline')}</p>
            </div>
          </div>
          <div className="ms-auto flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700">
              {t('app.demoBadge')}
            </span>
            <button
              type="button"
              onClick={toggleLang}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700"
            >
              <Globe size={14} className="me-1 inline-block align-[-2px]" />
              {t('header.langToggle')}
            </button>
            <button
              type="button"
              onClick={resetDemo}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700"
            >
              {t('header.reset')}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {/* Greeting */}
        <div className="animate-fade-slide">
          <h1 className="text-2xl font-extrabold sm:text-3xl">{t('header.greeting')}</h1>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
            <CalendarBlank size={16} />
            {fmtFullDate(today)} · {t('header.subtitle')}
          </p>
        </div>

        {/* Stats */}
        <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="animate-fade-slide rounded-2xl bg-indigo-600 p-5 text-white shadow-sm">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-indigo-200">
              <Wallet size={16} /> {t('stats.monthlyTotal')}
            </div>
            <p className="mt-2 text-3xl font-extrabold">{money(monthlyTotal)}</p>
            <p className="mt-1 text-xs text-indigo-200">{t('stats.monthlyTotalHint')}</p>
          </div>
          <div className="animate-fade-slide rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              <CalendarBlank size={16} /> {t('stats.upcomingWeek')}
            </div>
            <p className="mt-2 text-3xl font-extrabold">{money(dueThisWeek)}</p>
            <p className="mt-1 text-xs text-slate-500">{t('stats.upcomingWeekHint')}</p>
          </div>
          <div className="animate-fade-slide rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500">
              <CheckCircle size={16} /> {t('stats.activeAutopays')}
            </div>
            <p className="mt-2 text-3xl font-extrabold">
              {enabledAutopays.length}
              <span className="text-lg text-slate-400"> / {AUTOPAYS.length}</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">{t('stats.activeAutopaysHint')}</p>
          </div>
          <div
            className={`animate-fade-slide rounded-2xl bg-white p-5 shadow-sm ring-1 ${
              failedCount > 0 ? 'ring-red-200' : 'ring-slate-200'
            }`}
          >
            <div
              className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wide ${
                failedCount > 0 ? 'text-red-600' : 'text-slate-500'
              }`}
            >
              <WarningCircle size={16} /> {t('stats.failedPayments')}
            </div>
            <p className={`mt-2 text-3xl font-extrabold ${failedCount > 0 ? 'text-red-600' : ''}`}>
              {failedCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">{t('stats.failedPaymentsHint')}</p>
          </div>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-5">
          {/* Left column: autopayments + timeline */}
          <div className="space-y-6 lg:col-span-3">
            {/* Autopayments */}
            <section className="animate-fade-slide rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold">{t('autopay.title')}</h2>
                  <p className="mt-0.5 text-sm text-slate-500">{t('autopay.subtitle')}</p>
                </div>
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                  {money(monthlyTotal)}
                  {t('autopay.perMonth')}
                </span>
              </div>

              {/* Filters */}
              <div className="mt-4 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="me-1 text-xs font-bold text-slate-500">{t('autopay.filterCategory')}:</span>
                  {categories.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCatFilter(c)}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                        catFilter === c
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {c === 'all' ? t('autopay.all') : t(`cat.${c}`)}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="me-1 text-xs font-bold text-slate-500">{t('autopay.filterStatus')}:</span>
                  {statuses.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStatusFilter(s)}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                        statusFilter === s
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {s === 'all' ? t('autopay.all') : s === 'active' ? t('autopay.active') : t('autopay.paused')}
                    </button>
                  ))}
                </div>
              </div>

              {/* List */}
              <ul className="mt-4 divide-y divide-slate-100">
                {filteredAutopays.length === 0 && (
                  <li className="py-8 text-center">
                    <p className="text-sm font-bold text-slate-700">{t('autopay.empty')}</p>
                    <p className="mt-1 text-xs text-slate-500">{t('autopay.emptyHint')}</p>
                  </li>
                )}
                {filteredAutopays.map((a) => {
                  const Icon = ICONS[a.icon] ?? Play
                  const on = state.enabled[a.id]
                  const next = nextChargeDate(a.day, today)
                  return (
                    <li key={a.id} className="flex items-center gap-3 py-3.5">
                      <div
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: a.color }}
                      >
                        <Icon size={22} weight="fill" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">{a.name}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {t(`cat.${a.category}`)} · {t('autopay.nextCharge')}: {fmtDate(next)}
                        </p>
                      </div>
                      <div className="text-end">
                        <p className={`text-sm font-extrabold ${on ? '' : 'text-slate-400 line-through'}`}>
                          {money(a.amount)}
                        </p>
                        <p className="text-xs text-slate-400">{t('autopay.perMonth')}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={on}
                        aria-label={`${a.name} — ${on ? t('autopay.enabled') : t('autopay.paused')}`}
                        onClick={() => toggleAutopay(a.id)}
                        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                          on ? 'bg-indigo-600' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                            on ? 'start-5' : 'start-0.5'
                          }`}
                        />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>

            {/* Upcoming timeline */}
            <section className="animate-fade-slide rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6">
              <h2 className="text-lg font-extrabold">{t('timeline.title')}</h2>
              <p className="mt-0.5 text-sm text-slate-500">{t('timeline.subtitle')}</p>
              {upcoming.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">{t('timeline.empty')}</p>
              ) : (
                <ol className="relative mt-5 space-y-5 border-s-2 border-indigo-100 ps-5">
                  {upcoming.map(({ autopay, date }) => {
                    const Icon = ICONS[autopay.icon] ?? Play
                    return (
                      <li key={autopay.id} className="relative">
                        <span className="absolute -start-[29px] top-0 flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-white ring-4 ring-white">
                          <Icon size={13} weight="fill" />
                        </span>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold">{autopay.name}</p>
                            <p className="text-xs text-slate-500">
                              {fmtDate(date)} · {relativeLabel(date)}
                            </p>
                          </div>
                          <p className="text-sm font-extrabold text-indigo-700">{money(autopay.amount)}</p>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </section>
          </div>

          {/* Right column: methods + history */}
          <div className="space-y-6 lg:col-span-2">
            {/* Payment methods */}
            <section className="animate-fade-slide rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold">{t('methods.title')}</h2>
                  <p className="mt-0.5 text-sm text-slate-500">{t('methods.subtitle')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddCard((v) => !v)}
                  className="flex shrink-0 items-center gap-1 rounded-full bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-indigo-700"
                >
                  {showAddCard ? <X size={14} /> : <Plus size={14} />}
                  {t('methods.addCard')}
                </button>
              </div>

              {showAddCard && (
                <form
                  className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200"
                  onSubmit={(e) => {
                    e.preventDefault()
                    submitCard()
                  }}
                >
                  <p className="flex items-start gap-1.5 text-xs text-slate-500">
                    <CreditCard size={14} className="mt-0.5 shrink-0" />
                    {t('methods.demoNote')}
                  </p>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600" htmlFor="holder">
                      {t('methods.cardholder')}
                    </label>
                    <input
                      id="holder"
                      value={form.holder}
                      onChange={(e) => setForm((f) => ({ ...f, holder: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                      placeholder="Alex Morgan"
                    />
                    {formErrors.holder && <p className="mt-1 text-xs font-semibold text-red-600">{formErrors.holder}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600" htmlFor="number">
                      {t('methods.cardNumber')}
                    </label>
                    <input
                      id="number"
                      inputMode="numeric"
                      value={form.number}
                      onChange={(e) => setForm((f) => ({ ...f, number: formatCardNumberInput(e.target.value) }))}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                      placeholder="4242 4242 4242 4242"
                    />
                    {formErrors.number && <p className="mt-1 text-xs font-semibold text-red-600">{formErrors.number}</p>}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-600" htmlFor="expiry">
                        {t('methods.expiry')}
                      </label>
                      <input
                        id="expiry"
                        inputMode="numeric"
                        value={form.expiry}
                        onChange={(e) => setForm((f) => ({ ...f, expiry: formatExpiryInput(e.target.value) }))}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        placeholder="08/28"
                      />
                      {formErrors.expiry && <p className="mt-1 text-xs font-semibold text-red-600">{formErrors.expiry}</p>}
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-600" htmlFor="cvc">
                        {t('methods.cvc')}
                      </label>
                      <input
                        id="cvc"
                        inputMode="numeric"
                        value={form.cvc}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, cvc: e.target.value.replace(/\D/g, '').slice(0, 4) }))
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                        placeholder="123"
                      />
                      {formErrors.cvc && <p className="mt-1 text-xs font-semibold text-red-600">{formErrors.cvc}</p>}
                    </div>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="submit"
                      className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-bold text-white transition hover:bg-indigo-700"
                    >
                      {t('methods.add')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddCard(false)
                        setFormErrors({})
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
                    >
                      {t('methods.cancel')}
                    </button>
                  </div>
                </form>
              )}

              <ul className="mt-4 space-y-3">
                {state.cards.map((card) => (
                  <li key={card.id} className="rounded-xl border border-slate-200 p-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
                        <CreditCard size={20} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold">
                          {card.brand} •••• {card.last4}
                          {state.defaultCardId === card.id && (
                            <span className="ms-2 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                              {t('methods.default')}
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {card.holder} · {t('methods.expires')} {card.expiry}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteCard(card.id)}
                        aria-label={`${t('methods.delete')} ${card.brand} ${card.last4}`}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash size={16} />
                      </button>
                    </div>
                    {state.defaultCardId !== card.id && (
                      <button
                        type="button"
                        onClick={() => setState((s) => ({ ...s, defaultCardId: card.id }))}
                        className="mt-2 text-xs font-bold text-indigo-600 hover:text-indigo-800"
                      >
                        {t('methods.setDefault')}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            {/* Payment history */}
            <section className="animate-fade-slide rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6">
              <h2 className="text-lg font-extrabold">{t('history.title')}</h2>
              <p className="mt-0.5 text-sm text-slate-500">{t('history.subtitle')}</p>
              <ul className="mt-4 divide-y divide-slate-100">
                {state.history.length === 0 && (
                  <li className="py-6 text-center text-sm text-slate-500">{t('history.empty')}</li>
                )}
                {state.history.map((h) => {
                  const service = serviceById(h.serviceId)
                  const card = cardById(h.cardId)
                  const date = new Date(today)
                  date.setDate(date.getDate() - h.daysAgo)
                  const failed = h.status === 'failed'
                  return (
                    <li key={h.id} className="flex items-center gap-3 py-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                          failed ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'
                        }`}
                      >
                        {failed ? <WarningCircle size={18} /> : <CheckCircle size={18} />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">{service?.name ?? h.serviceId}</p>
                        <p className="text-xs text-slate-500">
                          {fmtDate(date)} · {card ? `${card.brand} •••• ${card.last4}` : t('history.method')}
                        </p>
                      </div>
                      <div className="text-end">
                        <p className="text-sm font-extrabold">{money(h.amount)}</p>
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            failed ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'
                          }`}
                        >
                          {failed ? t('history.failed') : t('history.paid')}
                        </span>
                      </div>
                      {failed && (
                        <button
                          type="button"
                          onClick={() => retryPayment(h.id)}
                          className="flex shrink-0 items-center gap-1 rounded-full bg-red-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-red-700"
                        >
                          <ArrowsClockwise size={13} />
                          {t('history.retry')}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          </div>
        </div>

        <p className="mt-8 flex items-center justify-center gap-1.5 text-center text-xs text-slate-400">
          <Receipt size={14} />
          {t('app.name')} · {t('app.tagline')}
        </p>
      </main>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-bold text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  )
}
