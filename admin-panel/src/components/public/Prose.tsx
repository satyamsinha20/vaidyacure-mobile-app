/** Simple text building blocks for the public website pages */
export const PageTitle = ({ title, date }: { title: string; date?: string }) => (
  <header className="mb-6">
    <h1 className="text-2xl font-black tracking-tight text-gray-900">{title}</h1>
    {date ? <p className="text-xs text-gray-500 mt-1">Last updated: {date}</p> : null}
  </header>
);

export const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mt-6">
    <h2 className="text-base font-bold text-gray-900 mb-2">{title}</h2>
    <div className="space-y-2">{children}</div>
  </section>
);

export const List = ({ items }: { items: React.ReactNode[] }) => (
  <ul className="list-disc pl-5 space-y-1.5">
    {items.map((item, i) => (
      <li key={i}>{item}</li>
    ))}
  </ul>
);
