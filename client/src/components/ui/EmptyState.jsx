/**
 * Empty state component
 * Usage: <EmptyState icon={Users} message="No customers yet" />
 */
export default function EmptyState({ icon: Icon, message, action, onAction }) {
  return (
    <div className="card" style={{ textAlign: "center", padding: "3rem 1.5rem" }}>
      {Icon && <Icon size={48} color="var(--color-text-muted)" style={{ margin: "0 auto 0.75rem", opacity: 0.5 }} />}
      <p style={{ color: "var(--color-text-secondary)", fontSize: "0.9375rem", marginBottom: action ? "1rem" : 0 }}>{message}</p>
      {action && (
        <button className="btn btn-primary btn-sm" onClick={onAction}>{action}</button>
      )}
    </div>
  )
}
