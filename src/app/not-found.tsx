import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="min-h-screen bg-[#09090b] text-white flex items-center justify-center p-6">
      <section className="w-full max-w-md flex flex-col gap-5 text-left border-t border-white/15 pt-6">
        <span className="font-mono text-xs text-zinc-500">404</span>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Pagina non trovata
        </h1>
        <p className="text-sm text-zinc-400 leading-relaxed">
          La risorsa richiesta non esiste oppure non hai accesso con il percorso specificato.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            href="/projects"
            className="min-h-[40px] px-4 rounded-lg bg-white hover:bg-zinc-200 text-black text-xs font-semibold inline-flex items-center transition-colors"
          >
            Vai ai progetti
          </Link>
          <Link
            href="/"
            className="min-h-[40px] px-4 rounded-lg border border-white/15 hover:border-white/30 text-zinc-300 hover:text-white text-xs font-medium inline-flex items-center transition-colors"
          >
            Torna alla home
          </Link>
        </div>
      </section>
    </main>
  );
}
