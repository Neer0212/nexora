export default function SuppliersLoading() {
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="animate-pulse">
        <div className="h-10 bg-surface-subtle rounded-xl w-48 mb-2"></div>
        <div className="h-5 bg-surface-subtle rounded-lg w-64"></div>
      </div>
      <div className="h-[400px] bg-surface rounded-xl border border-border-default animate-pulse"></div>
    </div>
  )
}
