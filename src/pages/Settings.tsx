import { useEffect, useState } from 'react'
import { useApp } from '../lib/context'
import { CURRENCIES } from '../lib/format'
import type { Company } from '../lib/types'
import { Button, Card, ErrorNote, Field, Input, PageHeader, Select, Textarea } from '../components/ui'

export default function Settings() {
  const { company, companyReady, saveCompany } = useApp()
  const [draft, setDraft] = useState<Company>(company)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (companyReady) setDraft(company)
  }, [companyReady, company])

  async function save() {
    setSaving(true)
    setError('')
    setSaved(false)
    try {
      await saveCompany({ ...draft, defaultVatRate: Number(draft.defaultVatRate) || 0 })
      setSaved(true)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="الإعدادات"
        subtitle="بيانات منشأتك التي تظهر في كل فاتورة، وإعدادات الترقيم والعملة."
        actions={
          <Button onClick={() => void save()} disabled={saving}>
            {saving ? 'جارٍ الحفظ…' : 'حفظ الإعدادات'}
          </Button>
        }
      />

      {error ? <ErrorNote message={error} /> : null}
      {saved ? (
        <p className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          تم حفظ الإعدادات.
        </p>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <Card className="p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-800">بيانات المنشأة</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="اسم المنشأة (بالعربية)">
              <Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            </Field>
            <Field label="الاسم بالإنجليزية" hint="اختياري">
              <Input dir="ltr" value={draft.nameEn} onChange={(event) => setDraft({ ...draft, nameEn: event.target.value })} />
            </Field>
            <Field label="الرقم الضريبي" hint="مطلوب لإظهار رمز QR على الفاتورة">
              <Input
                dir="ltr"
                value={draft.vatNumber}
                onChange={(event) => setDraft({ ...draft, vatNumber: event.target.value })}
                placeholder="3xxxxxxxxxxxxx3"
              />
            </Field>
            <Field label="السجل التجاري" hint="اختياري">
              <Input dir="ltr" value={draft.crNumber} onChange={(event) => setDraft({ ...draft, crNumber: event.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="العنوان">
                <Input value={draft.address} onChange={(event) => setDraft({ ...draft, address: event.target.value })} />
              </Field>
            </div>
            <Field label="الهاتف">
              <Input dir="ltr" value={draft.phone} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} />
            </Field>
            <Field label="البريد الإلكتروني">
              <Input dir="ltr" value={draft.email} onChange={(event) => setDraft({ ...draft, email: event.target.value })} />
            </Field>
            <Field label="العملة">
              <Select value={draft.currency} onChange={(event) => setDraft({ ...draft, currency: event.target.value })}>
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="نسبة الضريبة الافتراضية %">
              <Input
                type="number"
                min="0"
                step="any"
                value={draft.defaultVatRate}
                onChange={(event) => setDraft({ ...draft, defaultVatRate: Number(event.target.value) })}
              />
            </Field>
            <Field label="بادئة أرقام الفواتير">
              <Input dir="ltr" value={draft.invoicePrefix} onChange={(event) => setDraft({ ...draft, invoicePrefix: event.target.value })} />
            </Field>
            <Field label="بادئة أرقام عروض الأسعار">
              <Input dir="ltr" value={draft.quotePrefix} onChange={(event) => setDraft({ ...draft, quotePrefix: event.target.value })} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="بيانات السداد" hint="تظهر أسفل الفاتورة، مثل اسم البنك والآيبان">
                <Textarea
                  value={draft.bankDetails}
                  onChange={(event) => setDraft({ ...draft, bankDetails: event.target.value })}
                  placeholder="مثال: بنك الراجحي — آيبان SA00 0000 0000 0000 0000 0000"
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="ملاحظة أسفل الصفحة">
                <Input value={draft.footerNote} onChange={(event) => setDraft({ ...draft, footerNote: event.target.value })} />
              </Field>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-2 text-sm font-semibold text-slate-800">عن رمز الفوترة الإلكترونية</h2>
          <p className="text-xs leading-6 text-slate-600">
            يُنشئ التطبيق رمز QR وفق المرحلة الأولى (Phase 1) من متطلبات هيئة الزكاة والضريبة والجمارك: اسم البائع،
            الرقم الضريبي، تاريخ الفاتورة، الإجمالي مع الضريبة، وإجمالي الضريبة، مُشفّرة بصيغة TLV ثم Base64.
          </p>
          <p className="mt-3 text-xs leading-6 text-slate-600">
            المرحلة الثانية (الربط المباشر مع منصة فاتورة والتوقيع الإلكتروني) تحتاج شهادة CSID من الهيئة، وهي غير
            مشمولة في هذا الإصدار.
          </p>
        </Card>
      </div>
    </div>
  )
}
