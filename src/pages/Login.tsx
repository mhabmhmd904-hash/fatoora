import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Button, Card, ErrorNote, Field, Input } from '../components/ui'

export default function Login() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    if (!supabase) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (mode === 'signup') {
        const { error: signUpError } = await supabase.auth.signUp({ email, password })
        if (signUpError) throw signUpError
        setNotice('تم إنشاء الحساب. إذا كان تأكيد البريد مفعّلًا في مشروعك، افتح الرسالة ثم سجّل الدخول.')
        setMode('signin')
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
        if (signInError) throw signInError
      }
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
          {mode === 'signin' ? 'سجّل الدخول للمتابعة إلى فواتيرك.' : 'أنشئ حسابًا جديدًا.'}
        </p>

        <div className="mt-5 space-y-4">
          {error ? <ErrorNote message={error} /> : null}
          {notice ? (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>
          ) : null}
          <Field label="البريد الإلكتروني">
            <Input dir="ltr" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </Field>
          <Field label="كلمة المرور">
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
              setNotice('')
            }}
          >
            {mode === 'signin' ? 'ليس لديك حساب؟ أنشئ حسابًا' : 'لديك حساب؟ سجّل الدخول'}
          </button>
        </div>
      </Card>
    </div>
  )
}
