import { describe, expect, it } from "vitest";
import { validateBookingsForInvoiceTerm, validateCustomInvoiceBookingLinks } from "./bookingTermValidation";

describe("validateBookingsForInvoiceTerm", () => {
  it("accepts bookings from the invoice term", () => {
    expect(validateBookingsForInvoiceTerm([
      { id: "booking-1", class_schedules: { term_id: "term-3" } },
      { id: "booking-2", class_schedules: { term_id: "term-3" } },
    ], "term-3")).toBeNull();
  });

  it("rejects a booking from another term", () => {
    expect(validateBookingsForInvoiceTerm([
      { id: "booking-1", class_schedules: { term_id: "term-2" } },
    ], "term-3")).toBe("Every selected booking must belong to the active invoice term");
  });

  it("rejects bookings without term attribution", () => {
    expect(validateBookingsForInvoiceTerm([
      { id: "booking-1", class_schedules: { term_id: null } },
    ], "term-3")).toBe("One or more bookings do not have a term assigned");
  });
});

describe("custom invoice booking links", () => {
  const current = { id: "term-4-booking", class_schedules: { term_id: "term-4" } };

  it("accepts a monthly payment linked to the invoice term", () => {
    expect(validateCustomInvoiceBookingLinks([current.id], [current], "term-4")).toBeNull();
  });

  it("blocks historical bookings even if the handler and class names match", () => {
    expect(validateCustomInvoiceBookingLinks(["old"], [
      { id: "old", class_schedules: { term_id: "term-1" } },
    ], "term-4")).toBe("Every selected booking must belong to the active invoice term");
  });

  it("blocks deleted, unconfirmed, other-handler or other-branch links excluded by the save query", () => {
    expect(validateCustomInvoiceBookingLinks(["unavailable"], [current], "term-4"))
      .toBe("A selected class booking is no longer available for this handler and branch. Please select it again");
  });

  it("allows deliberately unlinked general billing", () => {
    expect(validateCustomInvoiceBookingLinks([], [], "term-4")).toBeNull();
  });

  it("requires the invoice term even for general billing", () => {
    expect(validateCustomInvoiceBookingLinks([], [], null))
      .toBe("Select an active term before creating the invoice");
  });
});