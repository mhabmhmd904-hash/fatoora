import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { store } from '../data/store'
import { useApp } from '../lib/context'
import { computeTotals, lineNet } from '../lib/totals'
import { formatDate, money, num, splitIssuedAt } from '../lib/format'
import { docIssuedAt } from '../lib/issued'
import { canRenderZatcaQr, zatcaQrDataUrl } from '../lib/zatca'
import type { Doc } from '../lib/types'

export default function PrintView() {
  const { id } = useParams()
  const { company } = useApp()
  const [doc, setDoc] = useState<Doc | null>(null)
  const [error, setError] = useState('')
  const [qr, setQr] = useState('')

  useEffect(() => {
    if (!id) return
    store
      .getDoc(id)
      .then((found) => {
        if (found) setDoc(found)
        else setError('لم يتم العثور على هذا المستند.')
      })
      .catch((err: Error) => setError(err.message))
  }, [id])

  const totals = doc ? computeTotals(doc) : null
  const showQr = Boolean(doc && doc.kind === 'invoice' && totals && canRenderZatcaQr(company.name, company.vatNumber))

  useEffect(() => {
    if (!doc || !totals || !showQr) {
      setQr('')
      return
    }
    let cancelled = false
    zatcaQrDataUrl(
      {
        sellerName: company.name,
        vatNumber: company.vatNumber,
        timestamp: docIssuedAt(doc),
        totalWithVat: totals.total,
        vatTotal: totals.vat,
      },
      260,
    )
      .then((url) => {
        if (!cancelled) setQr(url)
      })
      .catch(() => {
        if (!cancelled) setQr('')
      })
    return () => {
      cancelled = true
    }
  }, [doc, totals, showQr, company.name, company.vatNumber])

  if (error) return <div className="p-8 text-sm text-rose-700">{error}</div>
  if (!doc || !totals) return <div className="p-8 text-sm text-slate-500">جارٍ التحميل…</div>

  const factor = totals.subtotal > 0 ? (totals.subtotal - totals.discount) / totals.subtotal : 0
  const title =
    doc.kind === 'invoice'
      ? doc.clientVatNumber
        ? 'فاتورة ضريبية'
        : 'فاتورة ضريبية مبسطة'
      : 'عرض سعر'

  return (
    <div className="min-h-screen bg-slate-200 py-6">
      <div className="no-print mx-auto mb-4 flex max-w-[820px] items-center justify-between px-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            طباعة / حفظ PDF
          </button>
          <Link
            to={`/docs/${doc.id}`}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            تعديل
          </Link>
        </div>
        <span className="text-xs text-slate-500">اختر «حفظ كـ PDF» من نافذة الطباعة لحفظ الملف.</span>
      </div>

      <div className="print-sheet mx-auto max-w-[820px] bg-white p-10 shadow-md">
        <header className="flex items-start justify-between gap-6 border-b border-slate-200 pb-5">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{company.name || 'اسم المنشأة'}</h1>
            {company.nameEn ? <p className="mt-0.5 text-sm text-slate-500">{company.nameEn}</p> : null}
            <div className="mt-2 space-y-0.5 text-xs text-slate-600">
              {company.address ? <p>{company.address}</p> : null}
              {company.vatNumber ? (
                <p>
                  الرقم الضريبي: <span className="tnum">{company.vatNumber}</span>
                </p>
              ) : null}
              {company.crNumber ? (
                <p>
                  السجل التجاري: <span className="tnum">{company.crNumber}</span>
                </p>
              ) : null}
              {company.phone ? (
                <p>
                  هاتف: <span className="tnum">{company.phone}</span>
                </p>
              ) : null}
              {company.email ? <p>{company.email}</p> : null}
            </div>
          </div>
          <div className="text-left">
            <p className="rounded-lg bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-700">{title}</p>
            <p className="mt-2 text-sm text-slate-700">
              رقم المستند: <span className="tnum font-semibold">{doc.number}</span>
            </p>
            <p className="text-xs text-slate-600">
              تاريخ الإصدار: <span className="tnum">{formatDate(doc.issueDate)}</span>{' '}
              <span className="tnum">{splitIssuedAt(docIssuedAt(doc))?.time}</span>
            </p>
            {doc.secondDate ? (
              <p className="text-xs text-slate-600">
                {doc.kind === 'invoice' ? 'تاريخ الاستحقاق: ' : 'صالح حتى: '}
                <span className="tnum">{formatDate(doc.secondDate)}</span>
              </p>
            ) : null}
          </div>
        </header>

        <section className="mt-5 rounded-lg bg-slate-50 px-4 py-3">
          <p className="text-xs text-slate-500">فاتورة إلى</p>
          <p className="text-base font-semibold text-slate-900">{doc.clientName || 'عميل نقدي'}</p>
          <div className="mt-1 space-y-0.5 text-xs text-slate-600">
            {doc.clientVatNumber ? (
              <p>
                الرقم الضريبي: <span className="tnum">{doc.clientVatNumber}</span>
              </p>
            ) : null}
            {doc.clientAddress ? <p>{doc.clientAddress}</p> : null}
          </div>
        </section>

        <table className="mt-5 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-300 text-xs text-slate-500">
              <th className="py-2 text-right font-medium">#</th>
              <th className="py-2 text-right font-medium">الوصف</th>
              <th className="py-2 text-right font-medium">الكمية</th>
              <th className="py-2 text-right font-medium">الوحدة</th>
              <th className="py-2 text-right font-medium">سعر الوحدة</th>
              <th className="py-2 text-right font-medium">الضريبة</th>
              <th className="py-2 text-right font-medium">الصافي</th>
            </tr>
          </thead>
          <tbody>
            {doc.lines.map((line, index) => (
              <tr key={line.id} className="border-b border-slate-100 align-top">
                <td className="py-2 text-slate-500">
                  <span className="tnum">{index + 1}</span>
                </td>
                <td className="py-2 text-slate-800">{line.description || '—'}</td>
                <td className="py-2">
                  <span className="tnum">{num(line.quantity, 2)}</span>
                </td>
                <td className="py-2 text-slate-600">{line.unit}</td>
                <td className="py-2">
                  <span className="tnum">{num(line.unitPrice)}</span>
                </td>
                <td className="py-2">
                  <span className="tnum">{num(line.vatRate, 0)}%</span>
                </td>
                <td className="py-2">
                  <span className="tnum">{num(lineNet(line, factor))}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-5 flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-[320px] space-y-3">
            {showQr && qr ? (
              <div className="flex items-start gap-3">
                <img src={qr} alt="رمز الاستجابة السريعة للفاتورة" className="h-28 w-28" />
                <p className="mt-1 text-[11px] leading-5 text-slate-500">
                  امسح الرمز للتحقق من بيانات الفاتورة: اسم البائع، الرقم الضريبي، تاريخ الإصدار، الإجمالي مع الضريبة،
                  وإجمالي الضريبة.
                </p>
              </div>
            ) : null}
            {company.bankDetails ? (
              <div className="text-xs text-slate-600">
                <p className="font-semibold text-slate-700">بيانات السداد</p>
                <p className="whitespace-pre-line">{company.bankDetails}</p>
              </div>
            ) : null}
            {doc.notes ? (
              <div className="text-xs text-slate-600">
                <p className="font-semibold text-slate-700">ملاحظات</p>
                <p className="whitespace-pre-line">{doc.notes}</p>
              </div>
            ) : null}
          </div>

          <dl className="w-full max-w-[280px] space-y-1.5 text-sm">
            <Row label="الإجمالي قبل الضريبة" value={money(totals.subtotal, doc.currency)} />
            {totals.discount > 0 ? <Row label="الخصم" value={`- ${money(totals.discount, doc.currency)}`} /> : null}
            <Row label="الوعاء الضريبي" value={money(totals.taxable, doc.currency)} />
            <Row label="ضريبة القيمة المضافة" value={money(totals.vat, doc.currency)} />
            <div className="border-t border-slate-300 pt-1.5">
              <Row label="الإجمالي المستحق" value={money(totals.total, doc.currency)} strong />
            </div>
          </dl>
        </div>

        {company.footerNote ? (
          <p className="mt-8 border-t border-slate-200 pt-3 text-center text-[11px] text-slate-500">{company.footerNote}</p>
        ) : null}
      </div>
    </div>
  )
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className={strong ? 'font-semibold text-slate-900' : 'text-slate-500'}>{label}</dt>
      <dd className={strong ? 'font-bold text-slate-900' : 'text-slate-800'}>
        <span className="tnum">{value}</span>
      </dd>
    </div>
  )
}
