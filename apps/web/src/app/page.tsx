import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <div className="text-center max-w-2xl">
        <h1 className="text-4xl font-bold text-slate-900 mb-4">
          🏥 ByteBros OR Scheduler
        </h1>
        <p className="text-lg text-slate-600 mb-8">
          Intelligent Operating Room Scheduling with ML-Powered Duration Prediction
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
          <Link
            href="/dashboard"
            className="p-6 bg-white rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow"
          >
            <h2 className="text-xl font-semibold text-slate-800 mb-2">Dashboard</h2>
            <p className="text-sm text-slate-500">View daily schedule &amp; OR utilisation</p>
          </Link>

          <Link
            href="/scheduler"
            className="p-6 bg-white rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow"
          >
            <h2 className="text-xl font-semibold text-slate-800 mb-2">Scheduler</h2>
            <p className="text-sm text-slate-500">Gantt timeline with drag-and-drop</p>
          </Link>

          <Link
            href="/surgeries"
            className="p-6 bg-white rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow"
          >
            <h2 className="text-xl font-semibold text-slate-800 mb-2">Surgeries</h2>
            <p className="text-sm text-slate-500">Manage surgery requests &amp; status</p>
          </Link>

          <Link
            href="/equipment"
            className="p-6 bg-white rounded-xl shadow-sm border border-slate-200 hover:shadow-md transition-shadow"
          >
            <h2 className="text-xl font-semibold text-slate-800 mb-2">Equipment</h2>
            <p className="text-sm text-slate-500">Track availability &amp; sterilisation</p>
          </Link>
        </div>

        <p className="text-xs text-slate-400">
          ByteBros-P2-DevCon &bull; Multi-Tenant &bull; Constraint-Based Scheduling
        </p>
      </div>
    </main>
  );
}
