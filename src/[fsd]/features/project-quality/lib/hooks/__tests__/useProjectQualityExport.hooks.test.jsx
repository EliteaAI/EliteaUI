// @vitest-environment jsdom
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { act, renderHook } from '@testing-library/react';

import { useProjectQualityExport } from '../useProjectQualityExport.hooks';

const mocks = vi.hoisted(() => ({
  dispatch: vi.fn(),
  fetchEndpoint: vi.fn(),
  fetchAllRows: vi.fn(),
  exportToExcel: vi.fn(),
}));

vi.mock('react-redux', () => ({ useStore: () => ({ dispatch: mocks.dispatch }) }));
vi.mock('@/[fsd]/features/agent-monitoring/api', () => ({
  agentMonitoringApi: { endpoints: { agentMonitoringView: 'monitoringEndpoint' } },
}));
vi.mock('@/[fsd]/features/settings/api/analyticsApi', () => ({
  analyticsApi: { endpoints: { analyticsComplexity: 'complexityEndpoint' } },
}));
vi.mock('@/[fsd]/features/settings/api/discoveryCheckApi', () => ({
  discoveryCheckApi: { endpoints: { discoveryChecks: 'discoveryEndpoint' } },
}));
vi.mock('@/[fsd]/shared/lib/hooks', () => ({
  useSelectedProjectId: () => 3,
  useSelectedProjectName: () => 'My Project',
}));
vi.mock('@/[fsd]/shared/lib/utils', async importOriginal => ({
  ...(await importOriginal()),
  exportToExcel: mocks.exportToExcel,
}));
vi.mock('../../utils/fetchEndpoint.utils', () => ({
  fetchEndpoint: mocks.fetchEndpoint,
  fetchAllRows: mocks.fetchAllRows,
}));

const wrapper = initial => {
  const Wrapper = ({ children }) => <MemoryRouter initialEntries={[initial]}>{children}</MemoryRouter>;
  return Wrapper;
};
const render = (tabIds, initial = '/x?tab=complexity&period=7') =>
  renderHook(() => useProjectQualityExport(tabIds), { wrapper: wrapper(initial) });

describe('useProjectQualityExport', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchEndpoint.mockResolvedValue({ tiles: {}, items: [] });
    mocks.fetchAllRows.mockResolvedValue({ rows: [], counts: {}, meta: {} });
    mocks.exportToExcel.mockResolvedValue(undefined);
  });

  it('reads only the tabs the user may open and writes one workbook', async () => {
    const { result } = render(['overview', 'monitoring', 'discoverability']);
    await act(() => result.current.exportAll());
    expect(mocks.fetchEndpoint).toHaveBeenCalledWith(
      mocks.dispatch,
      'monitoringEndpoint',
      expect.objectContaining({ projectId: 3, limit: 500 }),
    );
    expect(mocks.fetchAllRows).toHaveBeenCalledTimes(1);
    expect(mocks.fetchAllRows).toHaveBeenCalledWith(mocks.dispatch, 'discoveryEndpoint', expect.anything());
    expect(mocks.exportToExcel).toHaveBeenCalledTimes(1);
    const [fileName, sheets] = mocks.exportToExcel.mock.calls[0];
    expect(fileName).toBe('project_quality_My_Project.xlsx');
    expect(sheets.map(sheet => sheet.sheetName)).toEqual(['Overview', 'Monitoring', 'Discoverability']);
    expect(result.current.isExporting).toBe(false);
    expect(result.current.isError).toBe(false);
  });

  it('follows the period of the address for the Complexity sheet', async () => {
    const { result } = render(['overview', 'complexity']);
    await act(() => result.current.exportAll());
    const [, endpoint, args] = mocks.fetchAllRows.mock.calls[0];
    expect(endpoint).toBe('complexityEndpoint');
    const days = (new Date(args.dateTo) - new Date(args.dateFrom)) / 86400000;
    expect(days).toBeGreaterThanOrEqual(7);
    expect(days).toBeLessThanOrEqual(8);
    expect(args).toMatchObject({ projectId: 3, sortBy: 'cu_median', search: '' });
  });

  it('reports a failure and can clear it', async () => {
    mocks.fetchAllRows.mockRejectedValue(new Error('down'));
    const { result } = render(['overview', 'complexity']);
    await act(() => result.current.exportAll());
    expect(result.current.isError).toBe(true);
    expect(result.current.isExporting).toBe(false);
    expect(mocks.exportToExcel).not.toHaveBeenCalled();
    act(() => result.current.clearError());
    expect(result.current.isError).toBe(false);
  });
});
