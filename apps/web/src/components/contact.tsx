export function Contact() {
  return (
    <section id="contact" className="scroll-mt-24 bg-slate-50 py-20 sm:py-28 lg:py-32" aria-labelledby="contact-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-16 lg:grid-cols-2">
          <div className="relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-brand-blue via-blue-600 to-blue-500 rounded-2xl blur opacity-20" aria-hidden="true" />
            <div className="relative rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
              <h2 id="contact-heading" className="text-3xl font-extrabold tracking-tight text-brand-navy sm:text-4xl">
                Get in touch
              </h2>
              <p className="mt-4 max-w-md text-slate-600">
                Ready to streamline your operations? Contact our team to learn more about EnterpriseX
                or schedule a personalized demo.
              </p>
              <div className="mt-8 space-y-4">
                <div className="flex items-start gap-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-brand-blue shrink-0">
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-brand-navy">Email</p>
                    <p className="text-sm text-slate-600">hello@enterprisex.app</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-brand-blue shrink-0">
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-brand-navy">Phone</p>
                    <p className="text-sm text-slate-600">+1 (555) 010-2026</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="mb-3 text-lg font-semibold text-brand-navy">Schedule a Demo</h3>
              <p className="mb-4 text-sm text-slate-600">
                See EnterpriseX in action with a personalized walkthrough of procurement, inventory, sales, and finance modules.
              </p>
              <form className="space-y-4">
                <div>
                  <label htmlFor="demo-name" className="block text-sm font-medium text-slate-700 mb-1">
                    Full name
                  </label>
                  <input
                    id="demo-name"
                    type="text"
                    className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-brand-navy placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
                    placeholder="John Doe"
                  />
                </div>
                <div>
                  <label htmlFor="demo-email" className="block text-sm font-medium text-slate-700 mb-1">
                    Work email
                  </label>
                  <input
                    id="demo-email"
                    type="email"
                    className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-brand-navy placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
                    placeholder="john@company.com"
                  />
                </div>
                <div>
                  <label htmlFor="demo-company" className="block text-sm font-medium text-slate-700 mb-1">
                    Company
                  </label>
                  <input
                    id="demo-company"
                    type="text"
                    className="block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-brand-navy placeholder:text-slate-400 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/20"
                    placeholder="Acme Corp"
                  />
                </div>
                <button type="submit" className="btn-primary w-full">
                  Request Demo
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
