import { useState } from 'react'
import { signIn, signUp } from '../lib/auth'
import type { SessionUser } from '../lib/auth'
import { Button, Card, ErrorNote, Field, Input } from '../components/ui'

export default function Login({
  onSignedIn,
  onTryDemo,
}: {
  onSignedIn: (user: SessionUser) => void
  onTryDemo: () => void
}) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    setBusy(true)
    setError('')
    try {
      const user = mode === 'signup' ? await signUp(email, password) : await signIn(email, password)
      onSignedIn(user)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <Card className="w-full max-w-sm p-6">
        <p className="text-xl font-bold text-brand-700">فاتورة</p>
        <p className="mt-1 text-sm text-slate-500">
          {mode === 'signin' ? 'سجّل الدخول للمتابعة إلى فواتيرك.' : 'أنشئ حسابًا جديدًا على هذا الموقع.'}
        </p>

        <div className="mt-5 space-y-4">
          {error ? <ErrorNote message={error} /> : null}
          <Field label="البريد الإلكتروني">
            <Input dir="ltr" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </Field>
          <Field label="كلمة المرور" hint={mode === 'signup' ? '8 أحرف على الأقل' : undefined}>
            <Input dir="ltr" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <Button className="w-full" onClick={() => void submit()} disabled={busy || !email || !password}>
            {busy ? 'جارٍ التنفيذ…' : mode === 'signin' ? 'دخول' : 'إنشاء حساب'}
          </Button>
          <button
            type="button"
            className="w-full text-center text-xs text-slate-500 hover:underline"
            onClick={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin')
              setError('')
            }}
          >
            {mode === 'signin' ? 'ليس لديك حساب؟ أنشئ حسابًا' : 'لديك حساب؟ سجّل الدخول'}
          </button>
          <div className="border-t border-slate-200 pt-4">
            <button
              type="button"
              className="w-full rounded-lg border border-brand-600 bg-white px-4 py-2.5 text-sm font-medium text-brand-700 hover:bg-brand-50"
              onClick={onTryDemo}
            >
              جرّب النظام من غير حساب
            </button>
            <p className="mt-2 text-center text-[11px] leading-5 text-slate-500">
              نسخة تجريبية ببيانات وهمية تعمل داخل متصفحك فقط، بلا تسجيل ولا خادم.
            </p>
          </div>
        </div>
      </Card>
    </div>
  )
}
