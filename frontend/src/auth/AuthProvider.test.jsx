import {
  act,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { UNAUTHORIZED_EVENT } from "../api/client";
import { useAuth } from "./useAuth";

const authMocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
}));

vi.mock("../services/authService", () => ({
  authService: authMocks,
}));

import { AuthProvider } from "./AuthProvider";


function AuthState() {
  const { isInitializing, user } = useAuth();

  if (isInitializing) {
    return <p>loading</p>;
  }

  return <p>{user?.username ?? "anonymous"}</p>;
}


describe("AuthProvider", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("restores an authenticated session before rendering the workspace", async () => {
    authMocks.getSession.mockResolvedValue({
      user: {
        id: 1,
        username: "admin",
        display_name: "Administrator",
        role: "administrator",
        is_active: true,
      },
    });

    render(
      <AuthProvider>
        <AuthState />
      </AuthProvider>,
    );

    expect(screen.getByText("loading")).toBeInTheDocument();
    expect(await screen.findByText("admin")).toBeInTheDocument();
  });

  it("clears the local session when any API request returns unauthorized", async () => {
    authMocks.getSession.mockResolvedValue({
      user: {
        id: 2,
        username: "operator",
        display_name: "Operator",
        role: "operator",
        is_active: true,
      },
    });

    render(
      <AuthProvider>
        <AuthState />
      </AuthProvider>,
    );

    expect(await screen.findByText("operator")).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
    });

    await waitFor(() => {
      expect(screen.getByText("anonymous")).toBeInTheDocument();
    });
  });
});
