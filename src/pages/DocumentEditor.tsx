import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { newDoc, store } from '../data/store'
import { useApp } from '../lib/context'
import { computeTotals, lineNet } from '../lib/totals'
import { addDays, money, num, round2, todayISO, uid, withIssueDate, withIssueTime } from '../lib/format'
import { docIssuedAt, docIssuedTime } from '../lib/issued'
import { canRenderZatcaQr, zatcaQrDataUrl } from '../lib/zatca'
import { kindLabels, statusLabels } from '../lib/types'
import type { CatalogItem, Client, Doc, DocKind, DocStatus, Line } from '../lib/types'
import { Button, Card, ErrorNote, Field, Input, PageHeader, Select, Textarea } from '../components/ui'

export default function DocumentEditor() {
  const { id, kind: kindParam } = useParams()
  const navigate = useNavigate()
  const { company } = useApp()
  const companyRef = useRef(company)
  companyRef.current = company

  const kind: DocKind = kindParam === 'quote' || kindParam === 'invoice' ? kindParam : 'invoice'
  const [doc, setDoc] = useState<Doc | null>(null)
  const [clients, setClients] = useState<Client[]>([])
  const [items, setItems] = useState<CatalogItem[]>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [qr, setQr] = useState('')

  useEffect(() => {
    let cancelled = false
    async function load() {
      const [clientRows, itemRows] = await Promise.all([store.listClients(), store.listItems()])
      if (cancelled) return
      setClients(clientRows)
      setItems(itemRows)
      if (id) {
        const found = await store.getDoc(id)
        if (cancelled) return
        if (found) setDoc(found)
        else setError('لم يتم العثور على هذا المستند.')
        return
      }
      const number = await store.nextNumber(kind)
      if (cancelled) return
      setDoc((current) => current ?? newDoc(kind, number, companyRef.current))
    }
    load().catch((err: Error) => setError(err.message))
    return () => {
      cancelled = true
    }
  }, [id, kind])

  const totals = useMemo(() => computeTotals(doc ?? { lines: [], discountAmount: 0 }), [doc])
  const showQr = Boolean(doc && doc.kind === 'invoice' && canRenderZatcaQr(company.name, company.vatNumber))

  useEffect(() => {
    if (!doc || !showQr) {
      setQr('')
      return
    }
    let cancelled = false
    zatcaQrDataUrl({
      sellerName: company.name,
      vatNumber: company.vatNumber,
      timestamp: docIssuedAt(doc),
      totalWithVat: totals.total,
      vatTotal: totals.vat,
    })
      .then((url) => {
        if (!cancelled) setQr(url)
      })
      .catch(() => {
        if (!cancelled) setQr('')
      })
    return () => {
      cancelled = true
    }
  }, [doc, showQr, company.name, company.vatNumber, totals.total, totals.vat])

  function patch(changes: Partial<Doc>) {
    setDoc((current) => (current ? { ...current, ...changes } : current))
  }

  function patchLine(lineId: string, changes: Partial<Line>) {
    setDoc((current) =>
      current
        ? { ...current, lines: current.lines.map((line) => (line.id === lineId ? { ...line, ...changes } : line)) }
        : current,
    )
  }

  function addLine() {
    setDoc((current) =>
      current
        ? {
            ...current,
            lines: [
              ...current.lines,
              { id: uid(), description: '', unit: 'حبة', quantity: 1, unitPrice: 0, vatRate: company.defaultVatRate },
            ],
          }
        : current,
    )
  }

  function removeLine(lineId: string) {
    setDoc((current) =>
      current && current.lines.length > 1
        ? { ...current, lines: current.lines.filter((line) => line.id !== lineId) }
        : current,
    )
  }

  function applyCatalog(lineId: string, itemId: string) {
    const item = items.find((row) => row.id === itemId)
    if (!item) return
    patchLine(lineId, {
      description: item.name,
      unit: item.unit,
      unitPrice: item.unitPrice,
      vatRate: item.vatRate,
    })
  }

  function applyClient(clientId: string) {
    const client = clients.find((row) => row.id === clientId)
    if (!client) {
      patch({ clientId: '', clientName: '', clientVatNumber: '', clientAddress: '' })
      return
    }
    patch({
      clientId: client.id,
      clientName: client.name,
      clientVatNumber: client.vatNumber,
      clientAddress: client.address,
    })
  }

  async function save(thenPrint = false) {
    if (!doc) return
    setSaving(true)
    setError('')
    try {
      const clean: Doc = {
        ...doc,
        clientName: doc.clientName.trim() || 'عميل نقدي',
        discountAmount: round2(Math.max(0, Number(doc.discountAmount) || 0)),
        lines: doc.lines
          .filter((line) => line.description.trim() || line.unitPrice > 0)
          .map((line) => ({
            ...line,
            quantity: Number(line.quantity) || 0,
            unitPrice: Number(line.unitPrice) || 0,
            vatRate: Number(line.vatRate) || 0,
          })),
        updatedAt: new Date().toISOString(),
      }
      if (clean.lines.length === 0) throw new Error('أضف بندًا واحدًا على الأقل قبل الحفظ.')
      await store.saveDoc(clean)
      setDoc(clean)
      if (thenPrint) navigate(`/docs/${clean.id}/print`)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function convertToInvoice() {
    if (!doc) return
    setSaving(true)
    setError('')
    try {
      const number = await store.nextNumber('invoice')
      const today = todayISO()
      const invoice: Doc = {
        ...doc,
        id: uid(),
        kind: 'invoice',
        number,
        status: 'draft',
        issueDate: today,
        secondDate: addDays(today, 30),
        convertedToId: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      await store.saveDoc(invoice)
      await store.saveDoc({ ...doc, convertedToId: invoice.id, updatedAt: new Date().toISOString() })
      navigate(`/docs/${invoice.id}`)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  if (!doc) {
    return <Card className="p-6 text-sm text-slate-500">{error || 'جارٍ التحميل…'}</Card>
  }

  const factor = totals.subtotal > 0 ? (totals.subtotal - totals.discount) / totals.subtotal : 0
  const secondDateLabel = doc.kind === 'invoice' ? 'تاريخ الاستحقاق' : 'صالح حتى'
  return (
    <div>
      <PageHeader
        title={`${id ? 'تعديل' : 'إنشاء'} ${kindLabels[doc.kind]}`}
        subtitle={`رقم المستند: ${doc.number}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate(doc.kind === 'invoice' ? '/invoices' : '/quotes')}>
              رجوع
            </Button>
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? 'جارٍ الحفظ…' : 'حفظ'}
            </Button>
            <Button variant="secondary" onClick={() => void save(true)} disabled={saving}>
              حفظ وطباعة
            </Button>
          </>
        }
      />

      {error ? <ErrorNote message={error} /> : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="mb-4 text-sm font-semibold text-slate-800">بيانات العميل</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="اختيار من العملاء المحفوظين">
                <Select value={doc.clientId} onChange={(event) => applyClient(event.target.value)}>
                  <option value="">— عميل جديد —</option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="اسم العميل">
                <Input value={doc.clientName} onChange={(event) => patch({ clientName: event.target.value })} placeholder="اسم العميل أو الجهة" />
              </Field>
              <Field label="الرقم الضريبي للعميل" hint="اختياري — للفواتير الضريبية الكاملة">
                <Input
                  value={doc.clientVatNumber}
                  onChange={(event) => patch({ clientVatNumber: event.target.value })}
                  placeholder="3xxxxxxxxxxxxx3"
                  dir="ltr"
                />
              </Field>
              <Field label="عنوان العميل">
                <Input value={doc.clientAddress} onChange={(event) => patch({ clientAddress: event.target.value })} />
              </Field>
              <Field label="تاريخ الإصدار">
                <Input
                  type="date"
                  value={doc.issueDate}
                  onChange={(event) =>
                    patch({ issueDate: event.target.value, issuedAt: withIssueDate(docIssuedAt(doc), event.target.value) })
                  }
                />
              </Field>
              <Field label="وقت الإصدار" hint="يدخل في رمز QR، ويُحفظ فلا يتغيّر عند إعادة الطباعة">
                <Input
                  type="time"
                  value={docIssuedTime(doc)}
                  onChange={(event) => patch({ issuedAt: withIssueTime(docIssuedAt(doc), event.target.value) })}
                />
              </Field>
              <Field label={secondDateLabel}>
                <Input type="date" value={doc.secondDate} onChange={(event) => patch({ secondDate: event.target.value })} />
              </Field>
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-800">البنود</h2>
              <Button variant="secondary" onClick={addLine}>
                إضافة بند
              </Button>
            </div>

            <div className="space-y-3">
              {doc.lines.map((line, index) => (
                <div key={line.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="grid gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-12">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-slate-500">بند {index + 1}</span>
                        {items.length > 0 ? (
                          <select
                            value=""
                            onChange={(event) => applyCatalog(line.id, event.target.value)}
                            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600"
                          >
                            <option value="">إدراج من البنود المحفوظة…</option>
                            {items.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name}
                              </option>
                            ))}
                          </select>
                        ) : null}
                      </div>
                      <Input
                        className="mt-2"
                        value={line.description}
                        onChange={(event) => patchLine(line.id, { description: event.target.value })}
                        placeholder="وصف البند أو الخدمة"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Field label="الكمية">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          value={line.quantity}
                          onChange={(event) => patchLine(line.id, { quantity: Number(event.target.value) })}
                        />
                      </Field>
                    </div>
                    <div className="sm:col-span-2">
                      <Field label="الوحدة">
                        <Input value={line.unit} onChange={(event) => patchLine(line.id, { unit: event.target.value })} />
                      </Field>
                    </div>
                    <div className="sm:col-span-3">
                      <Field label="سعر الوحدة">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          value={line.unitPrice}
                          onChange={(event) => patchLine(line.id, { unitPrice: Number(event.target.value) })}
                        />
                      </Field>
                    </div>
                    <div className="sm:col-span-2">
                      <Field label="ضريبة %">
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          value={line.vatRate}
                          onChange={(event) => patchLine(line.id, { vatRate: Number(event.target.value) })}
                        />
                      </Field>
                    </div>
                    <div className="flex items-end justify-between sm:col-span-3">
                      <div>
                        <p className="text-xs text-slate-500">الصافي</p>
                        <p className="text-sm font-semibold text-slate-800">
                          <span className="tnum">{num(lineNet(line, factor))}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeLine(line.id)}
                        className="rounded-md border border-rose-200 px-2 py-1 text-xs text-rose-700 hover:bg-rose-50"
                        disabled={doc.lines.length === 1}
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="خصم على الإجمالي" hint="قبل الضريبة، ويُوزّع على البنود نسبيًا">
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={doc.discountAmount}
                  onChange={(event) => patch({ discountAmount: Number(event.target.value) })}
                />
              </Field>
              <Field label="حالة المستند">
                <Select value={doc.status} onChange={(event) => patch({ status: event.target.value as DocStatus })}>
                  {(Object.keys(statusLabels) as DocStatus[]).map((value) => (
                    <option key={value} value={value}>
                      {statusLabels[value]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field label="ملاحظات تظهر في المستند">
              <Textarea
                className="mt-1"
                value={doc.notes}
                onChange={(event) => patch({ notes: event.target.value })}
                placeholder="شروط الدفع، مدة التنفيذ، أي ملاحظات أخرى…"
              />
            </Field>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-slate-800">الإجماليات</h2>
            <dl className="space-y-2 text-sm">
              <Row label="الإجمالي قبل الضريبة" value={money(totals.subtotal, doc.currency)} />
              <Row label="الخصم" value={`- ${money(totals.discount, doc.currency)}`} />
              <Row label="الوعاء الضريبي" value={money(totals.taxable, doc.currency)} />
              <Row label="ضريبة القيمة المضافة" value={money(totals.vat, doc.currency)} />
              <div className="border-t border-slate-200 pt-2">
                <Row label="الإجمالي المستحق" value={money(totals.total, doc.currency)} strong />
              </div>
            </dl>
          </Card>

          <Card className="p-5">
            <h2 className="mb-2 text-sm font-semibold text-slate-800">رمز الفوترة الإلكترونية</h2>
            {doc.kind === 'quote' ? (
              <p className="text-xs text-slate-500">
                رمز QR يُطبع على الفواتير فقط، وليس على عروض الأسعار.
              </p>
            ) : showQr ? (
              <div className="flex flex-col items-center gap-2">
                {qr ? (
                  <img src={qr} alt="رمز QR للفاتورة" className="h-40 w-40" />
                ) : (
                  <div className="h-40 w-40 animate-pulse rounded bg-slate-100" />
                )}
                <p className="text-center text-xs text-slate-500">
                  يُولَّد من اسم المنشأة ورقمها الضريبي وتاريخ الفاتورة وإجماليها، وفق المرحلة الأولى من متطلبات
                  هيئة الزكاة والضريبة والجمارك.
                </p>
              </div>
            ) : (
              <p className="text-xs text-amber-800">
                أضف اسم المنشأة والرقم الضريبي في{' '}
                <Link to="/settings" className="font-semibold underline">
                  الإعدادات
                </Link>{' '}
                ليظهر الرمز على الفاتورة.
              </p>
            )}
          </Card>

          {doc.kind === 'quote' ? (
            <Card className="p-5">
              <h2 className="mb-2 text-sm font-semibold text-slate-800">تحويل إلى فاتورة</h2>
              {doc.convertedToId ? (
                <Link to={`/docs/${doc.convertedToId}`} className="text-sm text-brand-700 hover:underline">
                  تم إنشاء فاتورة من هذا العرض — افتحها
                </Link>
              ) : (
                <>
                  <p className="mb-3 text-xs text-slate-500">
                    ينشئ فاتورة جديدة بنفس البنود وتاريخ استحقاق بعد 30 يومًا.
                  </p>
                  <Button onClick={() => void convertToInvoice()} disabled={saving}>
                    تحويل إلى فاتورة
                  </Button>
                </>
              )}
            </Card>
          ) : null}

          {id ? (
            <Link to={`/docs/${doc.id}/print`} className="block text-center text-sm text-brand-700 hover:underline">
              معاينة الطباعة / حفظ PDF
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  )
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className={strong ? 'font-semibold text-slate-900' : 'text-slate-500'}>{label}</dt>
      <dd className={strong ? 'font-bold text-slate-900' : 'text-slate-800'}>
        <span className="tnum">{value}</span>
      </dd>
    </div>
  )
}
