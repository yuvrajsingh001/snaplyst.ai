import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Signup from "./page";
const { replace, signUp } = vi.hoisted(() => ({
  replace: vi.fn(),
  signUp: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("@/lib/supabaseClient", () => ({
  isSupabaseConfigured: () => true,
  supabase: {
    auth: { getSession: async () => ({ data: { session: null } }), signUp },
  },
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
it.each([true, false])(
  "handles signup when immediate session is %s",
  async (active) => {
    signUp.mockResolvedValue({
      data: { session: active ? {} : null },
      error: null,
    });
    render(<Signup />);
    for (const label of ["Email", "Password", "Confirm password"])
      fireEvent.change(screen.getByLabelText(label), {
        target: {
          value: label === "Email" ? "test@example.com" : "sample-password",
        },
      });
    fireEvent.click(screen.getByRole("button", { name: "Sign up" }));
    if (active)
      await waitFor(() => expect(replace).toHaveBeenCalledWith("/profile"));
    else {
      expect(await screen.findByText(/Check your email/)).toBeInTheDocument();
      expect(replace).not.toHaveBeenCalled();
    }
  },
);
