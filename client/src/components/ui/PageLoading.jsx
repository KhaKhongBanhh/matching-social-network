import Icon from './Icon.jsx'

export default function PageLoading({ children }) {
  return <section className="page-loading" role="status" aria-live="polite">
    <div className="page-loading-label"><Icon name="refresh" size={18} /><span>{children}</span></div>
    <div className="page-loading-skeleton" aria-hidden="true"><span /><span /><span /><span /></div>
  </section>
}
