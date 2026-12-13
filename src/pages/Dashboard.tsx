import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { store } from '../data/store'
import { useApp } from '../lib/context'
import { computeTotals, isOverdue } from '../lib/totals'
import { formatDate, money } from '../lib/format'
import { kindLabels } from '../lib/types'
import type { Doc } from '../lib/types'
import { Button, Card, PageHeader, StatusPill } from '../components/ui'

export default function Dashboard() {
  const { company, companyReady } = useApp()
  const navigate = useNavigate()
  const [docs, setDocs] = useState<Doc[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    store
      .listDocs()
      .then(setDocs)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  const invoices = docs.filter((doc) => doc.kind === 'invoice')
  const quotes = docs.filter((doc) => doc.kind === 'quote')
  const sum = (rows: Doc[]) => rows.reduce((total, doc) => total + computeTotals(doc).total, 0)
  const paid = sum(invoices.filter((doc) => doc.status === 'paid'))
  const outstanding = sum(invoices.filter((doc) => doc.status === 'sent'))
  const openQuotes = quotes.filter((doc) => doc.status !== 'void')
  const overdue = invoices.filter(isOverdue)
  const recent = docs.slice(0, 6)

  const stats = [
    { label: 'محصّل', value: money(paid, company.currency), tone: 'text-emerald-700' },
    { label: 'مستحق لدى العملاء', value: money(outstanding, company.currency), tone: 'text-amber-700' },
    { label: 'عروض أسعار مفتوحة', value: String(openQuotes.length), tone: 'text-slate-800' },
    { label: 'فواتير متأخرة', value: String(overdue.length), tone: 'text-rose-700' },
  ]

  return (
    <div>
      <PageHeader
        title="لوحة التحكم"
        subtitle={
          company.name
            ? `${company.name} — ملخص آخر نشاطك`
            : 'أضف بيانات منشأتك من صفحة الإعدادات ليظهر رمز الفوترة على فواتيرك.'
        }
        actions={
          <>
            <Button onClick={() => navigate('/docs/new/invoice')}>فاتورة جديدة</Button>
            <Button variant="secondary" onClick={() => navigate('/docs/new/quote')}>
              عرض سعر جديد
            </Button>
          </>
        }
      />

      {error ? <p className="mb-4 text-sm text-rose-700">{error}</p> : null}

      {companyReady && !company.name ? (
        <Card className="mb-6 border-amber-200 bg-amber-50 p-4">
          <p className="text-sm text-amber-900">
            لم تُضبط بيانات المنشأة بعد. اسم المنشأة والرقم الضريبي مطلوبان لإظهار رمز الاستجابة السريعة (QR)
            المتوافق مع متطلبات الفوترة الإلكترونية.{' '}
            <Link to="/settings" className="font-semibold underline">
              اذهب إلى الإعدادات
            </Link>
          </p>
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="p-4">
            <p className="text-sm text-slate-500">{stat.label}</p>
            <p className={`mt-2 text-xl font-bold ${stat.tone}`}>
              <span className="tnum">{stat.value}</span>
            </p>
          </Card>
        ))}
      </div>

      <Card className="mt-6 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-800">أحدث المستندات</h2>
          <Link to="/invoices" className="text-sm text-brand-700 hover:underline">
            كل الفواتير
          </Link>
        </div>
        {loading ? (
          <p className="px-4 py-6 text-sm text-slate-500">جارٍ التحميل…</p>
        ) : recent.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-slate-500">
            لا توجد مستندات بعد. ابدأ بعرض سعر أو فاتورة.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-2 text-right font-medium">النوع</th>
                  <th className="px-4 py-2 text-right font-medium">الرقم</th>
                  <th className="px-4 py-2 text-right font-medium">العميل</th>
                  <th className="px-4 py-2 text-right font-medium">التاريخ</th>
                  <th className="px-4 py-2 text-right font-medium">الإجمالي</th>
                  <th className="px-4 py-2 text-right font-medium">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((doc) => (
                  <tr key={doc.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-2 text-slate-600">{kindLabels[doc.kind]}</td>
                    <td className="px-4 py-2">
                      <Link to={`/docs/${doc.id}`} className="font-medium text-brand-700 hover:underline">
                        <span className="tnum">{doc.number}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-2">{doc.clientName || '—'}</td>
                    <td className="px-4 py-2">
                      <span className="tnum">{formatDate(doc.issueDate)}</span>
                    </td>
                    <td className="px-4 py-2">
                      <span className="tnum">{money(computeTotals(doc).total, doc.currency)}</span>
                    </td>
                    <td className="px-4 py-2">
                      <StatusPill status={doc.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
