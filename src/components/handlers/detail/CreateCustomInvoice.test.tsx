import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CreateCustomInvoice } from "./CreateCustomInvoice";

const mocks = vi.hoisted(() => ({
  term: { termData: { id: "term-4", term_number: "4" }, selectedYear: 2026, isTermLoading: false },
  branch: { currentBranch: { id: "delta" } },
  queries: [] as Array<{ selection: string; filters: Record<string, unknown> }>,
  bookings: [] as any[],
  savedBookings: null as any[] | null,
  create: vi.fn(), number: vi.fn(), error: vi.fn(),
}));
vi.mock("@/context/TermContext", () => ({ useTerm: () => mocks.term }));
vi.mock("@/context/BranchContext", () => ({ useBranch: () => mocks.branch }));
vi.mock("@/hooks/useInvoices", () => ({ useInvoices: () => ({
  generateInvoiceNumber: mocks.number, createInvoice: { mutateAsync: mocks.create },
}) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: mocks.error } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => {
  const query = { selection: "", filters: {} as Record<string, unknown> };
  const builder = {
    select: (selection: string) => { query.selection = selection; return builder; },
    eq: (column: string, value: unknown) => { query.filters[column] = value; return builder; },
    in: (column: string, value: unknown) => { query.filters[column] = value; return builder; },
    then: (resolve: (value: unknown) => void) => {
      mocks.queries.push(query);
      const source = query.filters.id ? (mocks.savedBookings ?? mocks.bookings) : mocks.bookings;
      const data = source.filter(booking =>
        (!query.filters['class_schedules.term_id'] || booking.class_schedules.term_id === query.filters['class_schedules.term_id']) &&
        booking.class_schedules.classes.branch_id === query.filters['class_schedules.classes.branch_id']);
      return Promise.resolve({ data, error: null }).then(resolve);
    },
  };
  return builder;
} } }));

const booking = (id: string, term: string, branch = "delta") => ({
  id, dogs: { name: "Gordon" }, class_schedules: {
    term_id: term, start_time: "2026-10-03T13:00:00Z",
    classes: { name: "15h00 Working Trials", io_inventory_code: "WTD", branch_id: branch },
  },
});

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>
    <CreateCustomInvoice open onOpenChange={vi.fn()} clientId="benjamin" clientName="Benjamin McNally" />
  </QueryClientProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.queries = [];
  mocks.term = { termData: { id: "term-4", term_number: "4" }, selectedYear: 2026, isTermLoading: false };
  mocks.bookings = [booking("old", "term-1"), booking("current", "term-4"), booking("other-branch", "term-4", "randburg")];
  mocks.savedBookings = null;
  mocks.number.mockResolvedValue("new-invoice");
  mocks.create.mockResolvedValue({});
});
afterEach(cleanup);

async function enterMonthlyPayment() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Description"), "Monthly Working Trials");
  await user.clear(screen.getByLabelText("Unit Price (ZAR)"));
  await user.type(screen.getByLabelText("Unit Price (ZAR)"), "720");
  return user;
}

describe("custom invoice term-scoped monthly payments", () => {
  it("filters by handler, confirmed status, selected term and branch, then auto-links the sole eligible booking", async () => {
    mount();
    await screen.findByText(/\[Term 4, 2026\].*15h00 Working Trials - Gordon/);
    expect(mocks.queries[0].selection).toContain('class_schedule_id!inner');
    expect(mocks.queries[0].filters).toEqual({
      client_id: "benjamin", status: "confirmed",
      "class_schedules.term_id": "term-4", "class_schedules.classes.branch_id": "delta",
    });
    expect(screen.getByLabelText("IO Inventory Code (Optional)")).toHaveValue("WTD");
    const user = await enterMonthlyPayment();
    await user.click(screen.getByRole("button", { name: "Create Invoice" }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalled());
    expect(mocks.create.mock.calls[0][0]).toMatchObject({
      term_id: "term-4", branch_id: "delta", total: 720,
      items: [expect.objectContaining({ booking_id: "current", io_inventory_code: "WTD" })],
    });
  });

  it("blocks a booking whose term changed after the picker loaded", async () => {
    mount();
    await screen.findByText(/\[Term 4, 2026\].*15h00 Working Trials - Gordon/);
    mocks.savedBookings = [booking("current", "term-1")];
    const user = await enterMonthlyPayment();
    await user.click(screen.getByRole("button", { name: "Create Invoice" }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining("active invoice term")));
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.number).not.toHaveBeenCalled();
  });

  it("allows general billing when no class exists in the selected term", async () => {
    mocks.bookings = [booking("old", "term-1")];
    mount();
    await screen.findByText(/No confirmed class bookings in this term/);
    const user = await enterMonthlyPayment();
    await user.click(screen.getByRole("button", { name: "Create Invoice" }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalled());
    expect(mocks.create.mock.calls[0][0].items[0].booking_id).toBeUndefined();
  });

  it("does not guess when multiple bookings exist in the selected term", async () => {
    mocks.bookings = [booking("first", "term-4"), booking("second", "term-4")];
    mount();
    const selector = await screen.findByRole("combobox", { name: /Link to Class booking/ });
    expect(selector).toHaveTextContent("No link (general billing)");
    await waitFor(() => expect(mocks.queries).toHaveLength(1));
    expect(screen.getByLabelText("IO Inventory Code (Optional)")).toHaveValue("");
  });
});