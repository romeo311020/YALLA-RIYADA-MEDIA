import { Component, type ReactNode } from 'react'

/** Never leave a black page: show a small retry card and the technical reason. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { err: string | null }> {
  state = { err: null as string | null }
  static getDerivedStateFromError(e: unknown) { return { err: e instanceof Error ? e.message : String(e) } }
  componentDidCatch(e: unknown) { console.error('UI crash:', e) }
  render() {
    if (this.state.err === null) return this.props.children
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#05070C', color: '#fff', padding: 24, textAlign: 'center', fontFamily: 'system-ui, sans-serif' }}>
        <div>
          <p style={{ fontSize: 16, marginBottom: 8 }}>حصلت مشكلة في تحميل الصفحة</p>
          <p dir="ltr" style={{ fontSize: 12, opacity: 0.6, marginBottom: 16, maxWidth: 420 }}>{this.state.err}</p>
          <button type="button" onClick={() => window.location.reload()} style={{ height: 40, padding: '0 20px', borderRadius: 10, border: 0, background: '#B8FF3B', color: '#05070C', fontWeight: 700, cursor: 'pointer' }}>إعادة المحاولة</button>
        </div>
      </div>
    )
  }
}
