import type { Env } from '../_lib/env'
import { SESSION_COOKIE, SESSION_TTL_SECONDS } from '../_lib/env'
import { fail, json, numeric, readCookie, readJson, sessionCookie, str } from '../_lib/http'
import {
  createSessionToken,
  emailProblem,
  hashPassword,
  passwordProblem,
  readSessionToken,
  verifyPassword,
} from '../_lib/auth'
import {
  createUser,
  deleteClient,
  deleteDoc,
  deleteItem,
  findUserByEmail,
  findUserById,
  getCompany,
  getDoc,
  listClients,
  listDocs,
  listItems,
  nextNumber,
  saveCompany,
  upsertClient,
  upsertDoc,
  upsertItem,
} from '../_lib/db'
import type { ApiClient, ApiDoc, ApiItem } from '../_lib/db'

/**
 * The whole API lives in one catch-all Pages Function, `functions/api/[[path]].ts`,
 * so every route is visible in one place and the bundle stays small.
 *
 *   GET    /api/health
 *   POST   /api/auth/register   { email, password }
 *   POST   /api/auth/login      { email, password }
 *   POST   /api/auth/logout
 *   GET    /api/auth/me
 *   GET    /api/company
 *   PUT    /api/company         { company }
 *   GET    /api/clients
 *   POST   /api/clients         { client }
 *   DELETE /api/clients/:id
 *   GET    /api/items
 *   POST   /api/items           { item }
 *   DELETE /api/items/:id
 *   GET    /api/documents
 *   GET    /api/documents/:id
 *   POST   /api/documents       { document }
 *   DELETE /api/documents/:id
 *   GET    /api/number?kind=invoice|quote
 *
 * Auth is a signed HttpOnly session cookie (see _lib/auth.ts). Every data route
 * is scoped to the signed-in user id; there is no cross-tenant read path.
 */

function sessionSecret(env: Env): string {
  const secret = (env.SESSION_SECRET ?? '').trim()
  if (secret.length < 16) {
    throw new Error('SESSION_SECRET is missing or too short (set it with `wrangler pages secret put SESSION_SECRET`)')
  }
  return secret
}

function setSessionCookie(token: string, secure: boolean): string {
  return sessionCookie(token, SESSION_TTL_SECONDS, secure)
}

function isSecure(request: Request): boolean {
  return new URL(request.url).protocol === 'https:'
}

async function currentUserId(request: Request, env: Env): Promise<string | null> {
  const token = readCookie(request, SESSION_COOKIE)
  const userId = await readSessionToken(token, sessionSecret(env))
  if (!userId) return null
  const user = await findUserById(env.DB, userId)
  return user ? user.id : null
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env } = context
  const url = new URL(request.url)
  const raw = context.params.path
  const segments = Array.isArray(raw) ? raw.map(String) : raw ? [String(raw)] : []
  const method = request.method.toUpperCase()
  const [resource, second, third] = segments

  try {
    if (resource === 'health') {
      // `ready` tells the UI whether the API can actually serve users yet: with
      // no session secret every auth call would fail, so the app should stay in
      // demo mode instead of showing a login screen that cannot work.
      const secret = (env.SESSION_SECRET ?? '').trim()
      return json({ ok: true, storage: 'd1', auth: 'cookie', ready: secret.length >= 16 })
    }

    if (resource === 'auth') {
      if (second === 'register' && method === 'POST') {
        // Fail before touching the database, so a misconfigured secret cannot
        // leave a half-created account behind.
        sessionSecret(env)
        const body = await readJson<{ email?: string; password?: string }>(request)
        const emailIssue = emailProblem(body.email)
        if (emailIssue) return fail(emailIssue, 422)
        const passwordIssue = passwordProblem(body.password)
        if (passwordIssue) return fail(passwordIssue, 422)
        const email = (body.email as string).trim().toLowerCase()
        if (await findUserByEmail(env.DB, email)) return fail('هذا البريد مسجّل بالفعل.', 409)
        const id = crypto.randomUUID()
        await createUser(env.DB, id, email, await hashPassword(body.password as string))
        const token = await createSessionToken(id, sessionSecret(env), SESSION_TTL_SECONDS)
        return json(
          { user: { id, email } },
          201,
          { 'set-cookie': setSessionCookie(token, isSecure(request)) },
        )
      }

      if (second === 'login' && method === 'POST') {
        const body = await readJson<{ email?: string; password?: string }>(request)
        if (typeof body.email !== 'string' || typeof body.password !== 'string') {
          return fail('البريد الإلكتروني وكلمة المرور مطلوبان.', 422)
        }
        const user = await findUserByEmail(env.DB, body.email)
        const ok = user ? await verifyPassword(body.password, user.passwordHash) : false
        if (!user || !ok) return fail('البريد الإلكتروني أو كلمة المرور غير صحيحة.', 401)
        const token = await createSessionToken(user.id, sessionSecret(env), SESSION_TTL_SECONDS)
        return json(
          { user: { id: user.id, email: user.email } },
          200,
          { 'set-cookie': setSessionCookie(token, isSecure(request)) },
        )
      }

      if (second === 'logout' && method === 'POST') {
        return json({ ok: true }, 200, { 'set-cookie': sessionCookie('', 0, isSecure(request)) })
      }

      if (second === 'me' && method === 'GET') {
        const userId = await currentUserId(request, env)
        if (!userId) return json({ user: null })
        const user = await findUserById(env.DB, userId)
        return json({ user })
      }

      return fail('unknown auth route', 404)
    }

    // Everything below needs a session.
    const userId = await currentUserId(request, env)
    if (!userId) return fail('يجب تسجيل الدخول.', 401)

    if (resource === 'company') {
      if (method === 'GET') return json({ company: await getCompany(env.DB, userId) })
      if (method === 'PUT') {
        const body = await readJson<{ company?: Record<string, unknown> }>(request)
        if (!body.company || typeof body.company !== 'object') return fail('بيانات المنشأة مطلوبة.', 422)
        await saveCompany(env.DB, userId, body.company)
        return json({ company: body.company })
      }
      return fail('method not allowed', 405)
    }

    if (resource === 'clients') {
      if (method === 'GET') return json({ clients: await listClients(env.DB, userId) })
      if (method === 'POST') {
        const body = await readJson<{ client?: ApiClient }>(request)
        const client = body.client
        if (!client?.id || !str(client.name)) return fail('اسم العميل مطلوب.', 422)
        await upsertClient(env.DB, userId, {
          ...client,
          id: str(client.id, 64),
          name: str(client.name, 200),
          vatNumber: str(client.vatNumber, 40),
          email: str(client.email, 200),
          phone: str(client.phone, 40),
          address: str(client.address, 400),
          createdAt: str(client.createdAt, 40),
        })
        return json({ client })
      }
      if (method === 'DELETE') {
        const id = second ?? third
        if (!id) return fail('missing id', 400)
        await deleteClient(env.DB, userId, id)
        return json({ ok: true })
      }
      return fail('method not allowed', 405)
    }

    if (resource === 'items') {
      if (method === 'GET') return json({ items: await listItems(env.DB, userId) })
      if (method === 'POST') {
        const body = await readJson<{ item?: ApiItem }>(request)
        const item = body.item
        if (!item?.id || !str(item.name)) return fail('اسم البند مطلوب.', 422)
        await upsertItem(env.DB, userId, {
          ...item,
          id: str(item.id, 64),
          name: str(item.name, 300),
          unit: str(item.unit, 40),
          unitPrice: numeric(item.unitPrice),
          vatRate: numeric(item.vatRate),
        })
        return json({ item })
      }
      if (method === 'DELETE') {
        const id = second ?? third
        if (!id) return fail('missing id', 400)
        await deleteItem(env.DB, userId, id)
        return json({ ok: true })
      }
      return fail('method not allowed', 405)
    }

    if (resource === 'documents') {
      if (method === 'GET' && !second) return json({ documents: await listDocs(env.DB, userId) })
      if (method === 'GET' && second) {
        const doc = await getDoc(env.DB, userId, second)
        return doc ? json({ document: doc }) : fail('المستند غير موجود.', 404)
      }
      if (method === 'POST') {
        const body = await readJson<{ document?: ApiDoc }>(request)
        const doc = body.document
        if (!doc?.id) return fail('missing document id', 422)
        if (doc.kind !== 'invoice' && doc.kind !== 'quote') return fail('نوع المستند غير صحيح.', 422)
        if (!str(doc.number)) return fail('رقم المستند مطلوب.', 422)
        if (!Array.isArray(doc.lines)) return fail('بنود المستند غير صحيحة.', 422)
        try {
          await upsertDoc(env.DB, userId, doc)
        } catch (error) {
          const message = String((error as Error).message ?? '')
          if (message.includes('UNIQUE')) return fail('رقم المستند مستخدم بالفعل.', 409)
          throw error
        }
        return json({ document: doc })
      }
      if (method === 'DELETE' && second) {
        await deleteDoc(env.DB, userId, second)
        return json({ ok: true })
      }
      return fail('method not allowed', 405)
    }

    if (resource === 'number' && method === 'GET') {
      const kind = url.searchParams.get('kind') === 'quote' ? 'quote' : 'invoice'
      return json({ number: await nextNumber(env.DB, userId, kind) })
    }

    return fail('not found', 404)
  } catch (error) {
    const message = (error as Error).message ?? 'unexpected error'
    if (message.startsWith('SESSION_SECRET')) return fail(message, 500)
    if (message === 'empty request body' || message === 'invalid JSON body') return fail(message, 400)
    return fail(message, 500)
  }
}
