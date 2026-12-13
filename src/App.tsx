import { useEffect, useRef, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { supabase, supabaseConfigured } from './lib/supabase'
import { store } from './data/store'
import { AppContext } from './lib/context'
import { emptyCompany } from './lib/types'
import type { Company } from './lib/types'
import Dashboard from './pages/Dashboard'
import Documents from './pages/Documents'
import DocumentEditor from './pages/DocumentEditor'
import PrintView from './pages/PrintView'
import Clients from './pages/Clients'
import Items from './pages/Items'
import Settings from './pages/Settings'
import Login from './pages/Login'

const navItems = [
  { to: '/', label: 'لوحة التحكم', end: true },
  { to: '/quotes', label: 'عروض الأسعار', end: false },
  { to: '/invoices', label: 'الفواتير', end: false },
  { to: '/clients', label: 'العملاء', end: false },
  { to: '/items', label: 'البنود', end: false },
  { to: '/settings', label: 'الإعدادات', end: false },
]

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(!supabaseConfigured)
  const [company, setCompany] = useState<Company>(emptyCompany)
  const [companyReady, setCompanyReady] = useState(false)
  const location = useLocation()
  const signedIn = !supabaseConfigured || Boolean(session)
  const loadedFor = useRef<string>('')

  useEffect(() => {
    if (!supabase) return
    supabase.auth
      .getSession()
      .then(({ data }) => {
        setSession(data.session)
        setAuthReady(true)
      })
      .catch(() => setAuthReady(true))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!authReady) return
    if (!signedIn) {
      setCompanyReady(false)
      loadedFor.current = ''
      return
    }
    const key = session?.user.id ?? 'demo'
    if (loadedFor.current === key) return
    loadedFor.current = key
    store
      .getCompany()
      .then((value) => setCompany(value))
      .catch(() => setCompany(emptyCompany))
      .finally(() => setCompanyReady(true))
  }, [authReady, signedIn, session])

  async function saveCompany(next: Company) {
    await store.saveCompany(next)
    setCompany(next)
  }

  const value = { company, companyReady, saveCompany }

  if (!authReady) {
    return <Centered>جارٍ التحميل…</Centered>
  }

  if (!signedIn) {
    return <Login />
  }

  if (location.pathname.includes('/print')) {
    return (
      <AppContext.Provider value={value}>
        <Routes>
          <Route path="/docs/:id/print" element={<PrintView />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppContext.Provider>
    )
  }

  return (
    <AppContext.Provider value={value}>
      <div className="min-h-screen lg:flex">
        <aside className="no-print border-b border-slate-200 bg-white lg:min-h-screen lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-l">
          <div className="px-5 py-5">
            <p className="text-xl font-bold text-brand-700">فاتورة</p>
            <p className="mt-1 truncate text-sm text-slate-500">{company.name || 'لم يُضبط اسم المنشأة بعد'}</p>
            <p
              className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                supabaseConfigured ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
              }`}
            >
              {supabaseConfigured ? 'متصل بقاعدة البيانات' : 'وضع تجريبي — بيانات محلية'}
            </p>
          </div>
          <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          {supabaseConfigured ? (
            <div className="px-3 pb-5">
              <button
                type="button"
                onClick={() => {
                  void store.signOut()
                }}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
              >
                تسجيل الخروج
              </button>
            </div>
          ) : null}
        </aside>

        <main className="flex-1 px-4 py-6 lg:px-10 lg:py-8">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/quotes" element={<Documents kind="quote" />} />
            <Route path="/invoices" element={<Documents kind="invoice" />} />
            <Route path="/docs/new/:kind" element={<DocumentEditor />} />
            <Route path="/docs/:id" element={<DocumentEditor />} />
            <Route path="/clients" element={<Clients />} />
            <Route path="/items" element={<Items />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </AppContext.Provider>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen items-center justify-center text-slate-500">{children}</div>
}
