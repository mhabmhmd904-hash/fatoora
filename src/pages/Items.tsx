import { useEffect, useState } from 'react'
import { newItem, store } from '../data/store'
import { useApp } from '../lib/context'
import { money } from '../lib/format'
import type { CatalogItem } from '../lib/types'
import { Button, Card, EmptyState, Field, Input, PageHeader } from '../components/ui'

export default function Items() {
  const { company } = useApp()
  const [items, setItems] = useState<CatalogItem[]>([])
  const [draft, setDraft] = useState<CatalogItem | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    store.listItems().then(setItems).catch((err: Error) => setError(err.message))
  }, [])

  async function save() {
    if (!draft) return
    if (!draft.name.trim()) {
      setError('اسم البند مطلوب.')
      return
    }
    try {
      await store.saveItem(draft)
      setItems(await store.listItems())
      setDraft(null)
      setError('')
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function remove(item: CatalogItem) {
    if (!window.confirm(`حذف البند ${item.name}؟`)) return
    await store.deleteItem(item.id)
    setItems((current) => current.filter((row) => row.id !== item.id))
  }

  return (
    <div>
      <PageHeader
        title="البنود والخدمات"
        subtitle="قائمة أسعار جاهزة تُدرج في الفواتير وعروض الأسعار بضغطة واحدة."
        actions={<Button onClick={() => setDraft(newItem())}>بند جديد</Button>}
      />

      {error ? <p className="mb-4 text-sm text-rose-700">{error}</p> : null}

      {draft ? (
        <Card className="mb-6 p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-800">بند</h2>
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <Field label="الاسم أو الوصف">
                <Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
              </Field>
            </div>
            <Field label="الوحدة">
              <Input value={draft.unit} onChange={(event) => setDraft({ ...draft, unit: event.target.value })} />
            </Field>
            <Field label="سعر الوحدة">
              <Input
                type="number"
                min="0"
                step="any"
                value={draft.unitPrice}
                onChange={(event) => setDraft({ ...draft, unitPrice: Number(event.target.value) })}
              />
            </Field>
            <Field label="نسبة الضريبة %">
              <Input
                type="number"
                min="0"
                step="any"
                value={draft.vatRate}
                onChange={(event) => setDraft({ ...draft, vatRate: Number(event.target.value) })}
              />
            </Field>
          </div>
          <div className="mt-4 flex gap-2">
            <Button onClick={() => void save()}>حفظ</Button>
            <Button variant="ghost" onClick={() => setDraft(null)}>
              إلغاء
            </Button>
          </div>
        </Card>
      ) : null}

      {items.length === 0 && !draft ? (
        <EmptyState
          title="لا توجد بنود محفوظة"
          body="احفظ أسعار الخدمات أو المنتجات المتكررة لتوفير الوقت عند إنشاء الفواتير."
          action={<Button onClick={() => setDraft(newItem())}>بند جديد</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2 text-right font-medium">البند</th>
                <th className="px-4 py-2 text-right font-medium">الوحدة</th>
                <th className="px-4 py-2 text-right font-medium">السعر</th>
                <th className="px-4 py-2 text-right font-medium">الضريبة</th>
                <th className="px-4 py-2 text-right font-medium">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t border-slate-100">
                  <td className="px-4 py-2 font-medium text-slate-800">{item.name}</td>
                  <td className="px-4 py-2 text-slate-600">{item.unit}</td>
                  <td className="px-4 py-2">
                    <span className="tnum">{money(item.unitPrice, company.currency)}</span>
                  </td>
                  <td className="px-4 py-2">
                    <span className="tnum">{item.vatRate}%</span>
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setDraft(item)}
                        className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                      >
                        تعديل
                      </button>
                      <button
                        type="button"
                        onClick={() => void remove(item)}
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
