/**
 * 403 Forbidden view displayed when the authenticated user lacks a route permission.
 */
export default function ForbiddenView() {
  return (
    <div className="card empty">
      <h3>No access</h3>
      <p>
        Your account doesn&apos;t have permission to view this page. Ask an administrator to
        assign a role.
      </p>
    </div>
  )
}
