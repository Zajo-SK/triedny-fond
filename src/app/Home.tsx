export function Home({ onOpenCollection }: { onOpenCollection: (id: string) => void }) {
  void onOpenCollection
  return (
    <section aria-label="Domov">
      <h1>Domov</h1>
    </section>
  )
}
