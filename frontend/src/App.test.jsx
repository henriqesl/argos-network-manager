import {
  fireEvent,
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

import App from "./App";
import { I18nProvider } from "./i18n/I18nProvider";
import { monitoringService } from "./services/monitoringService";


const refresh = vi.fn().mockResolvedValue(undefined);
const authState = vi.hoisted(() => ({
  user: {
    id: 1,
    username: "operator",
    display_name: "Operations User",
    role: "operator",
    is_active: true,
  },
  isInitializing: false,
  initializationError: null,
  login: vi.fn(),
  logout: vi.fn(),
  restoreSession: vi.fn(),
}));


vi.mock("./hooks/useFleetDashboard", () => ({
  useFleetDashboard: () => ({
    routers: [
      {
        id: 7,
        name: "Core Router",
        management_ip: "10.3.3.7",
        status: "offline",
        is_active: true,
        cpu_usage_percent: 12,
      },
      {
        id: 8,
        name: "Disabled Router",
        management_ip: "10.3.3.8",
        status: "disabled",
        is_active: false,
        cpu_usage_percent: null,
      },
    ],
    monitoringStatus: {
      polling_mode: "standalone",
      worker_status: "running",
      cycle_in_progress: false,
      active_routers: 1,
      due_routers: 0,
      leased_routers: 0,
      poll_interval_seconds: 60,
      worker_id: "worker:test",
    },
    statistics: {
      total: 1,
      online: 0,
      offline: 1,
      cpuAlerts: 0,
    },
    isLoading: false,
    isRefreshing: false,
    error: null,
    lastUpdatedAt: new Date("2026-08-06T00:00:00Z"),
    refresh,
  }),
}));

vi.mock("./services/monitoringService", () => ({
  monitoringService: {
    triggerPolling: vi.fn(),
    getRouterMetrics: vi.fn().mockResolvedValue({
      sample_count: 0,
      points: [],
    }),
    getRouterWireGuard: vi.fn().mockResolvedValue({
      available: false,
      peers: [],
    }),
  },
}));

vi.mock("./auth/useAuth", () => ({
  useAuth: () => authState,
}));

vi.mock("./services/auditService", () => ({
  auditService: {
    list: vi.fn().mockResolvedValue({
      items: [],
      total: 0,
      offset: 0,
      limit: 25,
    }),
  },
}));

vi.mock("./services/alertService", () => ({
  alertService: {
    list: vi.fn().mockResolvedValue({
      items: [],
      total: 0,
      offset: 0,
      limit: 200,
    }),
    acknowledge: vi.fn(),
  },
}));


function renderApp() {
  return render(
    <I18nProvider>
      <App />
    </I18nProvider>,
  );
}


describe("operations workspace", () => {
  beforeEach(() => {
    window.location.hash = "";
    window.localStorage.removeItem("argos-tv-mode");
    refresh.mockClear();
    monitoringService.triggerPolling.mockReset();
    authState.user.role = "operator";
  });

  it("navigates between functional workspace sections", async () => {
    renderApp();

    expect(screen.getByRole("heading", {
      name: "Painel da frota",
    })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", {
      name: "Roteadores",
    }));

    expect(window.location.hash).toBe("#routers");
    expect(screen.getByRole("heading", {
      name: "Roteadores gerenciados",
    })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", {
      name: "Monitoramento",
    }));

    expect(await screen.findByRole("heading", {
      name: "Fila de coleta",
    }, {
      timeout: 5_000,
    })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", {
      name: "Alertas",
    }));

    expect(screen.getByRole("heading", {
      name: "Alertas operacionais",
    })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", {
      name: "Configurações",
    }));

    expect(screen.getByRole("heading", {
      name: "Idioma da interface",
    })).toBeInTheDocument();
  });

  it("persists the selected automatic refresh interval", () => {
    window.location.hash = "#settings";

    renderApp();

    fireEvent.change(screen.getByRole("combobox"), {
      target: {
        value: "30",
      },
    });

    expect(localStorage.getItem(
      "argos-refresh-interval-seconds",
    )).toBe("30");
  });

  it("switches the dashboard into a focused TV layout", () => {
    renderApp();

    fireEvent.click(screen.getByRole("button", {
      name: "Ativar modo TV",
    }));

    expect(screen.getByRole("button", {
      name: "Sair do modo TV",
    })).toBeInTheDocument();
    expect(localStorage.getItem("argos-tv-mode")).toBe("true");
    expect(screen.queryByRole("button", {
      name: "Roteadores",
    })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", {
      name: "Sair do modo TV",
    }));

    expect(screen.getByRole("button", {
      name: "Roteadores",
    })).toBeInTheDocument();
    expect(localStorage.getItem("argos-tv-mode")).toBeNull();
  });

  it("filters router inventory and reveals disabled records", () => {
    window.location.hash = "#routers";

    renderApp();

    expect(screen.queryByText("Disabled Router"))
      .not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", {
      name: "Mostrar desativados",
    }));

    expect(screen.getByText("Disabled Router"))
      .toBeInTheDocument();

    fireEvent.change(screen.getByRole("combobox", {
      name: "Filtrar por status",
    }), {
      target: {
        value: "offline",
      },
    });

    expect(screen.getByText("Core Router"))
      .toBeInTheDocument();
    expect(screen.queryByText("Disabled Router"))
      .not.toBeInTheDocument();
  });

  it("queues fleet polling from the monitoring page", async () => {
    window.location.hash = "#monitoring";
    monitoringService.triggerPolling.mockResolvedValue({
      queued: 1,
    });

    renderApp();

    fireEvent.click(await screen.findByRole("button", {
      name: "Solicitar coleta da frota",
    }));

    await waitFor(() => {
      expect(monitoringService.triggerPolling)
        .toHaveBeenCalledOnce();
    });

    expect(await screen.findByRole("status"))
      .toHaveTextContent("1 roteadores colocados na fila");
    expect(refresh).toHaveBeenCalled();
  });

  it("hides mutation controls from viewer accounts", async () => {
    authState.user.role = "viewer";
    window.location.hash = "#monitoring";

    renderApp();

    await screen.findByRole("heading", {
      name: "Fila de coleta",
    });

    expect(screen.queryByRole("button", {
      name: "Solicitar coleta da frota",
    })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", {
      name: "Roteadores",
    }));

    expect(screen.queryByRole("button", {
      name: "Adicionar roteador",
    })).not.toBeInTheDocument();
  });

  it("shows audit navigation only to administrators", async () => {
    const operatorView = renderApp();

    expect(screen.queryByRole("button", {
      name: "Auditoria",
    })).not.toBeInTheDocument();
    operatorView.unmount();

    authState.user.role = "administrator";
    const administratorView = renderApp();

    fireEvent.click(screen.getByRole("button", {
      name: "Auditoria",
    }));

    expect(await screen.findByRole("heading", {
      name: "Histórico de auditoria",
    })).toBeInTheDocument();

    administratorView.unmount();
  });
});
