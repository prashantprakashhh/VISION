export default function StudentLoading() {
  return (
    <div className="space-y-4 py-4" role="status" aria-live="polite">
      <span className="sr-only">Loading student workspace</span>
      <div className="skeleton h-36 rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="skeleton h-28 rounded-2xl" />)}</div>
      <div className="grid gap-4 lg:grid-cols-2"><div className="skeleton h-72 rounded-2xl" /><div className="skeleton h-72 rounded-2xl" /></div>
    </div>
  );
}
