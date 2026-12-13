import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { store } from '../data/store'
import { useApp } from '../lib/context'
import { computeTotals, isOverdue } from '../lib/totals'
import { formatDate, money } from '../lib/format'
import { kindLabels, statusLabels } from '../lib/types'
import type { Doc, DocKind, DocStatus } from '../lib/types'
import { Button, Card, EmptyState, Input, PageHeader, Select, StatusPill } from '../components/ui'

const statusFilters: Array<'all' | DocStatus> = ['all', 'draft', 'sent', 'paid', 'void']

export default function Documents({ kind }: { kind: DocKind }) {
  const { company } = useApp()
  const navigate = useNavigate()
  const [docs, setDocs] = useState<Doc[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'all' | DocStatus>('all')

  useEffect(() => {
    setLoading(true)
    store
      .listDocs()
      .then(setDocs)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }, [kind])

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase()
    return docs.filter((doc) => {
      if (doc.kind !== kind) return false
      if (status !== 'all' && doc.status !== status) return false
      if (!term) return true
      return `${doc.number} ${doc.clientName}`.toLowerCase().includes(term)
    })
  }, [docs, kind, query, status])

  async function remove(doc: Doc) {
    if (!window.confirm(`حذف ${kindLabels[doc.kind]} ${doc.number}؟ لا يمكن التراجع.`)) return
    await store.deleteDoc(doc.id)
    setDocs((current) => current.filter((row) => row.id !== doc.id))
  }

  const total = rows.reduce((sum, doc) => sum + computeTotals(doc).total, 0)

  return (
    <div>
      <PageHeader
        title={kind === 'invoice' ? 'الفواتير' : 'عروض الأسعار'}
        subtitle={
          kind === 'invoice'
            ? 'الفواتير الصادرة لعملائك، مع رمز QR للفوترة الإلكترونية عند طباعة الفاتورة.'
            : 'عروض الأسعار التي ترسلها للعملاء، ويمكن تحويل أي عرض إلى فاتورة بضغطة واحدة.'
        }
        actions={<Button onClick={() => navigate(`/docs/new/${kind}`)}>إنشاء {kindLabels[kind]}</Button>}
      />

      {error ? <p className="mb-4 text-sm text-rose-700">{error}</p> : null}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="ابحث بالرقم أو اسم العميل…"
          className="max-w-xs"
        />
        <Select value={status} onChange={(event) => setStatus(event.target.value as 'all' | DocStatus)} className="max-w-[160px]">
          {statusFilters.map((value) => (
            <option key={value} value={value}>
              {value === 'all' ? 'كل الحالات' : statusLabels[value]}
            </option>
          ))}
        </Select>
        <span className="text-sm text-slate-500">
          {rows.length} مستند — إجمالي <span className="tnum">{money(total, company.currency)}</span>
        </span>
      </div>

      {loading ? (
        <Card className="p-6 text-sm text-slate-500">جارٍ التحميل…</Card>
      ) : rows.length === 0 ? (
        <EmptyState
          title={`لا توجد ${kind === 'invoice' ? 'فواتير' : 'عروض أسعار'} بعد`}
          body="أنشئ أول مستند، واختر العميل والبنود، ثم اطبعه أو احفظه بصيغة PDF من نافذة الطباعة."
          action={<Button onClick={() => navigate(`/docs/new/${kind}`)}>إنشاء {kindLabels[kind]}</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-2 text-right font-medium">الرقم</th>
                  <th className="px-4 py-2 text-right font-medium">العميل</th>
                  <th className="px-4 py-2 text-right font-medium">التاريخ</th>
                  <th className="px-4 py-2 text-right font-medium">الإجمالي</th>
                  <th className="px-4 py-2 text-right font-medium">الحالة</th>
                  <th className="px-4 py-2 text-right font-medium">إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((doc) => (
                  <tr key={doc.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-2">
                      <Link to={`/docs/${doc.id}`} className="font-medium text-brand-700 hover:underline">
                        <span className="tnum">{doc.number}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-2">{doc.clientName || '—'}</td>
                    <td className="px-4 py-2">
                      <span className="tnum">{formatDate(doc.issueDate)}</span>
                      {isOverdue(doc) ? <span className="ms-2 text-xs text-rose-600">متأخرة</span> : null}
                    </td>
                    <td className="px-4 py-2">
                      <span className="tnum">{money(computeTotals(doc).total, doc.currency)}</span>
                    </td>
                    <td className="px-4 py-2">
                      <StatusPill status={doc.status} />
                    </td>
                    <td className="px-4 py-2">
                      <div className="flex flex-wrap gap-1">
                        <Link
                          to={`/docs/${doc.id}/print`}
                          className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-white"
                        >
                          طباعة
                        </Link>
                        <button
                          type="button"
                          onClick={() => void remove(doc)}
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
          </div>
        </Card>
      )}
    </div>
  )
}
