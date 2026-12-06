export default function AppLoading() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-7 w-56 rounded-lg bg-white/[0.06]" />
      <div className="h-4 w-80 max-w-full rounded bg-white/[0.04]" />
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <div key={index} className="panel h-28" />
        ))}
      </div>
      <div className="panel h-64" />
      <div className="panel h-56" />
    </div>
  );
}
