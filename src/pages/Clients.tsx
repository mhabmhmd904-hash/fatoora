import { useEffect, useState } from 'react'
import { newClient, store } from '../data/store'
import type { Client } from '../lib/types'
import { Button, Card, EmptyState, Field, Input, PageHeader, Textarea } from '../components/ui'

export default function Clients() {
  const [clients, setClients] = useState<Client[]>([])
  const [draft, setDraft] = useState<Client | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    store.listClients().then(setClients).catch((err: Error) => setError(err.message))
  }, [])

  async function save() {
    if (!draft) return
    if (!draft.name.trim()) {
      setError('اسم العميل مطلوب.')
      return
    }
    try {
      await store.saveClient(draft)
      setClients(await store.listClients())
      setDraft(null)
      setError('')
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function remove(client: Client) {
    if (!window.confirm(`حذف العميل ${client.name}؟`)) return
    await store.deleteClient(client.id)
    setClients((current) => current.filter((row) => row.id !== client.id))
  }

  return (
    <div>
      <PageHeader
        title="العملاء"
        subtitle="عملاؤك المحفوظون، لتعبئة بيانات الفاتورة تلقائيًا."
        actions={<Button onClick={() => setDraft(newClient())}>عميل جديد</Button>}
      />

      {error ? <p className="mb-4 text-sm text-rose-700">{error}</p> : null}

      {draft ? (
        <Card className="mb-6 p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-800">{draft.name ? 'تعديل عميل' : 'عميل جديد'}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="الاسم">
              <Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            </Field>
            <Field label="الرقم الضريبي" hint="اختياري">
              <Input
                dir="ltr"
                value={draft.vatNumber}
                onChange={(event) => setDraft({ ...draft, vatNumber: event.target.value })}
              />
            </Field>
            <Field label="البريد الإلكتروني">
              <Input dir="ltr" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} />
            </Field>
            <Field label="الهاتف">
              <Input dir="ltr" value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="العنوان">
                <Textarea value={draft.address} onChange={(event) => setDraft({ ...draft, address: event.target.value })} />
              </Field>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <Button onClick={() => void save()}>حفظ</Button>
            <Button variant="ghost" onClick={() => setDraft(null)}>
              إلغاء
            </Button>
          </div>
        </Card>
      ) : null}

      {clients.length === 0 && !draft ? (
        <EmptyState
          title="لا يوجد عملاء بعد"
          body="أضف عميلًا واحدًا على الأقل، أو اكتب اسم العميل مباشرة داخل الفاتورة."
          action={<Button onClick={() => setDraft(newClient())}>عميل جديد</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2 text-right font-medium">الاسم</th>
                <th className="px-4 py-2 text-right font-medium">الرقم الضريبي</th>
                <th className="px-4 py-2 text-right font-medium">الهاتف</th>
                <th className="px-4 py-2 text-right font-medium">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {clients.map((client) => (
                <tr key={client.id} className="border-t border-slate-100">
                  <td className="px-4 py-2 font-medium text-slate-800">{client.name}</td>
                  <td className="px-4 py-2 text-slate-600">
                    <span className="tnum">{client.vatNumber || '—'}</span>
                  </td>
                  <td className="px-4 py-2 text-slate-600">
                    <span className="tnum">{client.phone || '—'}</span>
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setDraft(client)}
                        className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                      >
                        تعديل
                      </button>
                      <button
                        type="button"
                        onClick={() => void remove(client)}
                        className="rounded-md border border-rose-200 px-2 py-1 text-xs text-rose-700 hover:bg-rose-50"
                      >
                        حذف
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  )
}
