/**
 * Placeholder view for routes that do not yet have a dedicated React implementation.
 */
export default function ComingSoonView({ title, legacy }) {
  return (
    <div className="card empty">
      <h3>{title || 'Coming Soon'}</h3>
      <p>Not built yet.</p>
      {legacy && (
        <p className="muted">
          Port it from <code>{legacy}</code> in the old frontend.
        </p>
      )}
    </div>
  )
}
