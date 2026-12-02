export function About() {
  return (
    <section id="about" className="scroll-mt-24 bg-white py-20 sm:py-28 lg:py-32" aria-labelledby="about-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-16 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-blue">About EnterpriseX</p>
            <h2 id="about-heading" className="mt-3 text-3xl font-extrabold tracking-tight text-brand-navy sm:text-4xl">
              Built for operators who need one source of truth
            </h2>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-600">
              EnterpriseX connects procurement, warehouse operations, sales, and finance so every
              purchase order, stock movement, invoice, and payment lives in a single controlled workflow.
              Role-based access keeps each team focused on the work they own.
            </p>
            <ul className="mt-10 grid gap-4 sm:grid-cols-2">
              {[
                'Purchase-to-pay visibility',
                'Real-time inventory control',
                'Order-to-cash tracking',
                'Finance-ready audit trails',
              ].map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-slate-600">
                  <span className="mt-1 flex h-5 w-5 items-center justify-center rounded-full bg-brand-blue/10 text-brand-blue">
                    <svg className="h-2.5 w-2.5" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-2 gap-6">
            {[
              { value: '4+', label: 'Core ERP modules' },
              { value: '1', label: 'Unified data model' },
              { value: 'RBAC', label: 'Role-based security' },
              { value: '24/7', label: 'Operational control' },
            ].map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-slate-200 bg-slate-50 p-6 hover:border-brand-blue/50 transition-colors duration-300">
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
