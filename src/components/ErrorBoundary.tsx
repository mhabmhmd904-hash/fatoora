import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/** Removes only this app's own keys, so a reset cannot touch anything else. */
function clearLocalData(): void {
  const keys: string[] = []
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index)
    if (key && key.startsWith('fatoora.')) keys.push(key)
  }
  keys.forEach((key) => localStorage.removeItem(key))
}

/**
 * A render error used to leave a bare "Unexpected Application Error!" screen.
 * Anything a visitor can hit now gets a readable message and one button that
 * clears this app's browser data and reloads, which is the fix in demo mode.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('fatoora: render failed', error, info.componentStack)
  }

  private reset = (): void => {
    clearLocalData()
    window.location.reload()
  }

  render(): ReactNode {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div dir="rtl" style={{ padding: '48px 24px', fontFamily: 'Tajawal, system-ui, sans-serif' }}>
        <div style={{ maxWidth: 560, margin: '0 auto' }}>
          <h1 style={{ fontSize: 22, marginBottom: 12 }}>حدث خطأ غير متوقع</h1>
          <p style={{ lineHeight: 1.8, color: '#444' }}>
            أوقف المتصفح عرض البرنامج. في الوضع التجريبي تكون البيانات محفوظة في هذا المتصفح
            فقط، وإعادة تعيينها تُرجع النظام إلى حالته الأولى.
          </p>
          <button
            type="button"
            onClick={this.reset}
            style={{
              marginTop: 20,
              padding: '12px 20px',
              borderRadius: 8,
              border: 'none',
              background: '#1f6f4a',
              color: '#fff',
              fontSize: 16,
              cursor: 'pointer',
            }}
          >
            إعادة تعيين البيانات وإعادة التحميل
          </button>
          <details style={{ marginTop: 24, color: '#777', fontSize: 13 }}>
            <summary style={{ cursor: 'pointer' }}>تفاصيل الخطأ</summary>
            <pre style={{ whiteSpace: 'pre-wrap', marginTop: 8 }}>{error.message}</pre>
          </details>
        </div>
      </div>
    )
  }
}
