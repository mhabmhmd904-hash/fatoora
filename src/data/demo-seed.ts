import { emptyCompany } from '../lib/types'
import type { CatalogItem, Client, Company, Doc, DocStatus, Line } from '../lib/types'

/**
 * Demo data for the no-backend mode.
 *
 * A visitor who opens the demo link should see a system in use, not an empty
 * screen, so the demo mode starts with one company, its clients, a price
 * catalogue and a mix of paid, sent, overdue and draft documents. Everything
 * here is invented. The UI labels demo mode clearly and offers a reset.
 */
export const DEMO_SEED_KEY = 'fatoora.demo.seed.v1'

/** Stored demo data from an older schema is replaced, never migrated. */
export const DEMO_SCHEMA = 'v2'

export const demoCompany: Company = {
  ...emptyCompany,
  name: 'مؤسسة نور التجارية',
  nameEn: 'Noor Trading Est.',
  vatNumber: '310123456700003',
  crNumber: '1010456789',
  address: 'الرياض، حي العليا، طريق الملك فهد، مبنى 2130',
  phone: '+966 50 123 4567',
  email: 'billing@noor-demo.sa',
  currency: 'SAR',
  defaultVatRate: 15,
  invoicePrefix: 'INV',
  quotePrefix: 'QT',
  bankDetails: 'بنك الراجحي\nآيبان: SA44 2000 0001 2345 6789 1234',
  footerNote: 'بيانات تجريبية للعرض — مؤسسة نور التجارية (وهمية)',
}

function client(id: string, name: string, vatNumber: string, address: string, phone = '', email = ''): Client {
  return { id, name, vatNumber, email, phone, address, createdAt: '2026-06-01T09:00:00.000Z' }
}

export const demoClients: Client[] = [
  client('c-ofoq', 'شركة الأفق للمقاولات', '300987654300003', 'جدة، حي الروضة، شارع الأمير سلطان', '+966 55 987 6543', 'ap@ofoq-demo.sa'),
  client('c-warda', 'متجر الوردة', '', 'الدمام، حي الشاطئ', '+966 53 222 1188'),
  client('c-rawasi', 'مؤسسة رواسي للاستشارات', '310555666700003', 'الرياض، حي الملقا', '+966 54 700 9090', 'info@rawasi-demo.sa'),
  client('c-nakheel', 'عيادة النخيل الطبية', '311222333400003', 'الرياض، حي الياسمين', '+966 56 431 2200'),
  client('c-bait', 'مطاعم بيت الكبسة', '', 'الخبر، حي العقربية', '+966 50 889 3344'),
  client('c-durra', 'شركة درة التقنية', '312444555600003', 'جدة، حي الحمراء', '+966 58 112 7755', 'finance@durra-demo.sa'),
  client('c-lamsa', 'صالون لمسة أنيقة', '', 'مكة المكرمة، حي العزيزية', '+966 59 664 8899'),
  client('c-turath', 'جمعية إحياء التراث', '', 'المدينة المنورة، حي قربان', '+966 57 330 2020'),
]

export const demoItems: CatalogItem[] = [
  { id: 'i-identity', name: 'تصميم هوية بصرية كاملة', unit: 'مشروع', unitPrice: 4500, vatRate: 15 },
  { id: 'i-maintenance', name: 'صيانة الموقع الإلكتروني', unit: 'شهر', unitPrice: 800, vatRate: 15 },
  { id: 'i-photo', name: 'تصوير منتجات', unit: 'صورة', unitPrice: 35, vatRate: 15 },
  { id: 'i-campaign', name: 'إدارة حملة إعلانية شهرية', unit: 'شهر', unitPrice: 2500, vatRate: 15 },
  { id: 'i-fitout', name: 'تركيب وتشطيب', unit: 'متر مربع', unitPrice: 120, vatRate: 15 },
  { id: 'i-consult', name: 'استشارة تسويقية', unit: 'ساعة', unitPrice: 350, vatRate: 15 },
]

function line(id: string, description: string, unit: string, quantity: number, unitPrice: number, vatRate = 15): Line {
  return { id, description, unit, quantity, unitPrice, vatRate }
}

interface DocSpec {
  id: string
  kind: 'quote' | 'invoice'
  number: string
  client: Client
  issueDate: string
  issuedAt: string
  secondDate: string
  status: DocStatus
  lines: Line[]
  discount?: number
  notes?: string
  convertedToId?: string
}

function build(spec: DocSpec): Doc {
  return {
    id: spec.id,
    kind: spec.kind,
    number: spec.number,
    clientId: spec.client.id,
    clientName: spec.client.name,
    clientVatNumber: spec.client.vatNumber,
    clientAddress: spec.client.address,
    issueDate: spec.issueDate,
    issuedAt: spec.issuedAt,
    secondDate: spec.secondDate,
    status: spec.status,
    lines: spec.lines,
    discountAmount: spec.discount ?? 0,
    notes: spec.notes ?? 'السداد خلال 30 يومًا من تاريخ الإصدار.',
    currency: 'SAR',
    convertedToId: spec.convertedToId ?? '',
    createdAt: `${spec.issueDate}T08:00:00.000Z`,
    updatedAt: `${spec.issueDate}T08:00:00.000Z`,
  }
}

const [ofoq, warda, rawasi, nakheel, bait, durra, lamsa, turath] = demoClients
const [identity, maintenance, photo, campaign, fitout, consult] = demoItems

export const demoDocs: Doc[] = [
  build({
    id: 'd-inv-1',
    kind: 'invoice',
    number: 'INV-2026-0001',
    client: ofoq,
    issueDate: '2026-08-18',
    issuedAt: '2026-08-18T10:24:11+03:00',
    secondDate: '2026-09-17',
    status: 'paid',
    lines: [line('l1', identity.name, identity.unit, 1, identity.unitPrice), line('l2', maintenance.name, maintenance.unit, 2, maintenance.unitPrice)],
    notes: 'تم السداد بتحويل بنكي. شكرًا لتعاملكم معنا.',
  }),
  build({
    id: 'd-inv-2',
    kind: 'invoice',
    number: 'INV-2026-0002',
    client: rawasi,
    issueDate: '2026-09-29',
    issuedAt: '2026-09-29T13:05:40+03:00',
    secondDate: '2026-10-29',
    status: 'paid',
    lines: [line('l1', campaign.name, campaign.unit, 2, campaign.unitPrice), line('l2', consult.name, consult.unit, 6, consult.unitPrice)],
    discount: 400,
  }),
  build({
    id: 'd-inv-3',
    kind: 'invoice',
    number: 'INV-2026-0003',
    client: nakheel,
    issueDate: '2026-10-21',
    issuedAt: '2026-10-21T09:41:02+03:00',
    secondDate: '2026-11-20',
    status: 'sent',
    lines: [line('l1', photo.name, photo.unit, 40, photo.unitPrice), line('l2', maintenance.name, maintenance.unit, 3, maintenance.unitPrice)],
    notes: 'السداد خلال 30 يومًا من تاريخ الإصدار. الفاتورة متأخرة عن موعدها.',
  }),
  build({
    id: 'd-inv-4',
    kind: 'invoice',
    number: 'INV-2026-0004',
    client: durra,
    issueDate: '2026-11-24',
    issuedAt: '2026-11-24T11:12:55+03:00',
    secondDate: '2026-12-24',
    status: 'sent',
    lines: [line('l1', fitout.name, fitout.unit, 45, fitout.unitPrice), line('l2', consult.name, consult.unit, 4, consult.unitPrice)],
  }),
  build({
    id: 'd-inv-5',
    kind: 'invoice',
    number: 'INV-2026-0005',
    client: bait,
    issueDate: '2026-12-10',
    issuedAt: '2026-12-10T16:38:20+03:00',
    secondDate: '2027-01-09',
    status: 'draft',
    lines: [line('l1', photo.name, photo.unit, 60, photo.unitPrice), line('l2', campaign.name, campaign.unit, 1, campaign.unitPrice)],
    notes: 'مسودة لم تُرسل بعد.',
  }),
  build({
    id: 'd-qt-1',
    kind: 'quote',
    number: 'QT-2026-0001',
    client: warda,
    issueDate: '2026-11-30',
    issuedAt: '2026-11-30T12:02:33+03:00',
    secondDate: '2026-12-14',
    status: 'sent',
    lines: [line('l1', identity.name, identity.unit, 1, identity.unitPrice), line('l2', photo.name, photo.unit, 25, photo.unitPrice)],
    notes: 'عرض سعر صالح لمدة أسبوعين.',
  }),
  build({
    id: 'd-qt-2',
    kind: 'quote',
    number: 'QT-2026-0002',
    client: lamsa,
    issueDate: '2026-12-03',
    issuedAt: '2026-12-03T09:18:07+03:00',
    secondDate: '2026-12-17',
    status: 'sent',
    lines: [line('l1', campaign.name, campaign.unit, 1, campaign.unitPrice), line('l2', photo.name, photo.unit, 30, photo.unitPrice)],
    discount: 150,
    notes: 'عرض سعر صالح لمدة أسبوعين.',
  }),
  build({
    id: 'd-qt-3',
    kind: 'quote',
    number: 'QT-2026-0003',
    client: turath,
    issueDate: '2026-12-11',
    issuedAt: '2026-12-11T14:45:59+03:00',
    secondDate: '2026-12-25',
    status: 'draft',
    lines: [line('l1', identity.name, identity.unit, 1, identity.unitPrice), line('l2', consult.name, consult.unit, 3, consult.unitPrice)],
    notes: 'مسودة عرض سعر لجمعية إحياء التراث.',
  }),
]
