import {
  act,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { I18nProvider } from "../i18n/I18nProvider";

const serviceMocks = vi.hoisted(() => ({
  getById: vi.fn(),
  getRouterWireGuard: vi.fn(),
  triggerRouterPolling: vi.fn(),
}));

vi.mock("../services/routerService", () => ({
  routerService: {
    getById: serviceMocks.getById,
  },
}));

vi.mock("../services/monitoringService", () => ({
  monitoringService: {
    getRouterWireGuard:
      serviceMocks.getRouterWireGuard,
    triggerRouterPolling:
      serviceMocks.triggerRouterPolling,
  },
}));

import { RouterDetailDrawer } from "./RouterDetailDrawer";


const INITIAL_POLL_FINISHED_AT =
  "2026-08-05T10:00:00Z";

function buildRouter(overrides = {}) {
  return {
    id: 7,
    name: "Matriz",
    management_ip: "10.200.0.21",
    api_port: 8729,
    use_ssl: true,
    is_active: true,
    model: "RB5009",
    identity: "Matriz",
    routeros_version: "7.20",
    certificate_expires_at: "2030-08-09T12:00:00Z",
    status: "online",
    cpu_usage_percent: 12,
    memory_usage_percent: 34,
    uptime_seconds: 3600,
    last_checked_at: INITIAL_POLL_FINISHED_AT,
    last_seen_at: INITIAL_POLL_FINISHED_AT,
    last_poll_finished_at:
      INITIAL_POLL_FINISHED_AT,
    last_error: null,
    ...overrides,
  };
}

function renderDrawer(props = {}) {
  return render(
    <I18nProvider>
      <RouterDetailDrawer
        canManageRouters
        canPoll
        isOpen
        routerId={7}
        onClose={vi.fn()}
        onChanged={vi.fn()}
        {...props}
      />
    </I18nProvider>,
  );
}


describe("RouterDetailDrawer polling", () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    serviceMocks.triggerRouterPolling.mockResolvedValue({
      queued: 1,
    });
    serviceMocks.getRouterWireGuard.mockResolvedValue({
      available: false,
      peers: [],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("refreshes metrics after individual polling completes", async () => {
    const initialRouter = buildRouter();
    const refreshedRouter = buildRouter({
      cpu_usage_percent: 42,
      last_poll_finished_at:
        "2026-08-05T10:01:00Z",
    });
    const onChanged = vi.fn();

    serviceMocks.getById
      .mockResolvedValueOnce(initialRouter)
      .mockResolvedValueOnce(refreshedRouter);

    renderDrawer({ onChanged });

    await screen.findByText("Métricas operacionais");

    vi.useFakeTimers();

    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", {
          name: "Coletar agora",
        }),
      );
      await Promise.resolve();
    });

    expect(serviceMocks.triggerRouterPolling)
      .toHaveBeenCalledWith(7);
    expect(screen.getByText(
      "Coleta solicitada. Aguardando o poller...",
    )).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000);
    });

    expect(screen.getByText(
      "Coleta concluída e métricas atualizadas.",
    )).toBeInTheDocument();
    expect(screen.getByText("42%"))
      .toBeInTheDocument();
    expect(onChanged)
      .toHaveBeenCalledWith(refreshedRouter);
  });

  it("stops checking when the drawer closes", async () => {
    serviceMocks.getById.mockResolvedValue(
      buildRouter(),
    );

    const view = renderDrawer();

    await screen.findByText("Métricas operacionais");

    vi.useFakeTimers();

    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", {
          name: "Coletar agora",
        }),
      );
      await Promise.resolve();
    });

    expect(screen.getByText(
      "Coleta solicitada. Aguardando o poller...",
    )).toBeInTheDocument();

    await act(async () => {
      view.rerender(
        <I18nProvider>
          <RouterDetailDrawer
            canManageRouters
            canPoll
            isOpen={false}
            routerId={7}
            onClose={vi.fn()}
            onChanged={vi.fn()}
          />
        </I18nProvider>,
      );
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });

    expect(serviceMocks.getById).toHaveBeenCalledOnce();
  });
});
