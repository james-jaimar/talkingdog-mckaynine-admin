# Project rules

- Class creation and editing share ReportMonthField so month selection, clearing, and saved historical values behave consistently.
- Class report-month propagation runs atomically in the database, changes reporting metadata only, and preserves independent allocations and ambiguous invoices to avoid reallocating unrelated revenue.
- Invoice financial triggers run only on inserts or edits to financial inputs; reporting metadata changes must preserve stored totals, discounts, statuses, and InvoicesOnline details.
- Invoice edit item validation explicitly retains inventory codes and item types; imported invoice fees use the shared inventory metadata rules so validation and alternate creation paths cannot silently discard categorization.
- Monthly franchise report and PDF share discount annotations derived from saved invoice metadata; annotations never alter fee calculations and distinguish shared allocations from direct reductions.
- Custom invoice booking queries are scoped by selected invoice term, handler, confirmed status and class branch; revalidate links on save with shared booking-term validation to prevent historical schedules losing monthly commission.
- Vitest uses the shared jsdom setup and Vite alias in vitest.config.ts; component tests mock Supabase and use fresh QueryClients so billing checks never touch live data.