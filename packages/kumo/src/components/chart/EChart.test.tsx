import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { Chart } from "./EChart";

const createMockChart = () => ({
  setOption: vi.fn(),
  dispatchAction: vi.fn(),
  on: vi.fn(),
  off: vi.fn(),
  resize: vi.fn(),
  dispose: vi.fn(),
});

describe("Chart", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("resizes the newly initialized chart instance after toggling isDarkMode", () => {
    const callbacks: ResizeObserverCallback[] = [];

    class MockResizeObserver {
      callback: ResizeObserverCallback;
      constructor(callback: ResizeObserverCallback) {
        this.callback = callback;
        callbacks.push(callback);
      }
      observe() {
        // Trigger initial observation callback (skipped by Chart)
        this.callback([], this as unknown as ResizeObserver);
      }
      unobserve() {}
      disconnect() {}
    }

    vi.stubGlobal("ResizeObserver", MockResizeObserver);

    const lightChart = createMockChart();
    const darkChart = createMockChart();
    const init = vi
      .fn()
      .mockReturnValueOnce(lightChart)
      .mockReturnValueOnce(darkChart);
    const mockEcharts = { init } as any;

    const { rerender } = render(
      <Chart echarts={mockEcharts} options={{}} isDarkMode={false} />,
    );

    expect(init).toHaveBeenCalledTimes(1);

    // Toggle theme: EChart disposes lightChart and creates darkChart
    rerender(<Chart echarts={mockEcharts} options={{}} isDarkMode={true} />);

    expect(lightChart.dispose).toHaveBeenCalledTimes(1);
    expect(init).toHaveBeenCalledTimes(2);

    // Simulate container resize after theme toggle
    for (const cb of callbacks) {
      cb([], {} as ResizeObserver);
    }

    expect(lightChart.resize).not.toHaveBeenCalled();
    expect(darkChart.resize).toHaveBeenCalledTimes(1);
  });
});
