export function About() {
  return (
    <section id="about" className="scroll-mt-24 bg-slate-50 py-20 sm:py-28" aria-labelledby="about-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-16 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-blue">About EnterpriseX</p>
            <h2 id="about-heading" className="mt-3 text-3xl font-extrabold tracking-tight text-brand-navy sm:text-4xl">
              Built for operators who need one source of truth
            </h2>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
              EnterpriseX connects procurement, warehouse operations, sales, and finance so every
              purchase order, stock movement, invoice, and payment lives in a single controlled workflow.
              Role-based access keeps each team focused on the work they own.
            </p>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2">
              {[
                'Purchase-to-pay visibility',
                'Real-time inventory control',
                'Order-to-cash tracking',
                'Finance-ready audit trails',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm font-medium text-slate-700">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-blue" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              { value: '4', label: 'Core ERP modules' },
              { value: '1', label: 'Unified data model' },
              { value: 'RBAC', label: 'Role-based security' },
              { value: '24/7', label: 'Operational control' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <p className="text-2xl font-extrabold text-brand-blue sm:text-3xl">{stat.value}</p>
                <p className="mt-2 text-sm font-medium text-slate-600">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
