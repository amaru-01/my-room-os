// Task 1 placeholder: proves the scheme tokens and elevation recipe render.
// Replaced by MotionConfig + AppShell + routed view in Task 11.
export default function App() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[640px] flex-col gap-5 px-4 py-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-2">Amaru Room OS</p>

      <section className="neu-face neu-raised rounded-card p-[18px]">
        <h1 className="text-[17px] leading-6 font-semibold text-1">WLED Strip</h1>
        <p className="mt-1 text-[15px] leading-[22px] font-medium text-2">
          Aurora · <span className="text-accent-text tabular-nums">72%</span>
        </p>

        <div
          className="neu-inset mt-5 h-3 rounded-full"
          role="presentation"
        >
          <div className="h-full w-[72%] rounded-full bg-accent" />
        </div>
      </section>
    </main>
  )
}
