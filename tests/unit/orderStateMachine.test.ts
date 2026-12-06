import { describe, expect, it } from "vitest";
import {
  canRoleTransitionOrder,
  isValidOrderTransition,
} from "../../packages/shared/src/constants/enums.js";

describe("Order Lifecycle State Machine & Role Permissions", () => {
  it("allows primary lifecycle transitions in strict order", () => {
    expect(isValidOrderTransition("PENDING_APPROVAL", "CONFIRMED")).toBe(true);
    expect(isValidOrderTransition("CONFIRMED", "PREPARING")).toBe(true);
    expect(isValidOrderTransition("PREPARING", "READY")).toBe(true);
    expect(isValidOrderTransition("READY", "SERVED")).toBe(true);
  });

  it("blocks backward or skipped transitions", () => {
    expect(isValidOrderTransition("PENDING_APPROVAL", "PREPARING")).toBe(false);
    expect(isValidOrderTransition("PENDING_APPROVAL", "SERVED")).toBe(false);
    expect(isValidOrderTransition("SERVED", "CANCELLED")).toBe(false);
    expect(isValidOrderTransition("REJECTED", "CONFIRMED")).toBe(false);
  });

  it("enforces role boundaries on transitions", () => {
    // Kitchen cannot approve or reject customer orders
    expect(canRoleTransitionOrder("KITCHEN", "PENDING_APPROVAL", "CONFIRMED")).toBe(false);
    expect(canRoleTransitionOrder("KITCHEN", "PENDING_APPROVAL", "REJECTED")).toBe(false);
    // Kitchen can advance confirmed orders to preparing and ready
    expect(canRoleTransitionOrder("KITCHEN", "CONFIRMED", "PREPARING")).toBe(true);
    expect(canRoleTransitionOrder("KITCHEN", "PREPARING", "READY")).toBe(true);
    // Kitchen cannot mark served
    expect(canRoleTransitionOrder("KITCHEN", "READY", "SERVED")).toBe(false);
    // Front-desk staff can approve, reject, and serve, but cannot hijack kitchen prep
    expect(canRoleTransitionOrder("STAFF", "PENDING_APPROVAL", "CONFIRMED")).toBe(true);
    expect(canRoleTransitionOrder("STAFF", "PENDING_APPROVAL", "REJECTED")).toBe(true);
    expect(canRoleTransitionOrder("STAFF", "READY", "SERVED")).toBe(true);
    expect(canRoleTransitionOrder("STAFF", "CONFIRMED", "PREPARING")).toBe(false);
  });
});
