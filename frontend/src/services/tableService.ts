import api from './api';
import type { Table, TableStatus, TableSession, OccupancyStats } from '@/types';

// ============================================================================
// API Response Types
// ============================================================================

interface TableResponse {
  table: Table;
}

interface TablesResponse {
  tables: Table[];
  total: number;
}

interface SessionsResponse {
  sessions: TableSession[];
  total: number;
}

export interface WaiterRequestResponse {
  id: string;
  tableId: string;
  restaurantId: string;
  type: string;
  status: string;
  notes?: string;
  requestedAt: string;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
  completedAt?: string;
  tableNumber?: number;
}

// ============================================================================
// Request Types
// ============================================================================

export interface CreateTableRequest {
  restaurantId: string;
  tableNumber: number;
  name?: string;
  capacity: number;
  section?: string;
  location?: string;
  notes?: string;
}

export interface UpdateTableRequest {
  tableNumber?: number;
  name?: string;
  capacity?: number;
  section?: string;
  location?: string;
  notes?: string;
  isActive?: boolean;
}

export interface TableFilter {
  restaurantId: string;
  status?: TableStatus;
  section?: string;
  location?: string;
  limit?: number;
  offset?: number;
}

export interface OccupyTableRequest {
  orderId?: string;
  occupiedBy?: string;
  customerName?: string;
  partySize?: number;
}

export interface ReleaseTableRequest {
  totalAmount?: number;
  needsCleaning?: boolean;
}

// ============================================================================
// Table Service
// ============================================================================

export const tableService = {
  async list(filter: TableFilter): Promise<TablesResponse> {
    const params = new URLSearchParams();
    params.append('restaurant_id', filter.restaurantId);
    if (filter.status) {
      params.append('status', filter.status);
    }
    if (filter.section) {
      params.append('section', filter.section);
    }
    if (filter.location) {
      params.append('location', filter.location);
    }
    if (filter.limit) {
      params.append('limit', filter.limit.toString());
    }
    if (filter.offset) {
      params.append('offset', filter.offset.toString());
    }

    const response = await api.get<TablesResponse>(`/tables?${params.toString()}`);
    return response.data;
  },

  async get(id: string): Promise<TableResponse> {
    const response = await api.get<TableResponse>(`/tables/${id}`);
    return response.data;
  },

  async create(data: CreateTableRequest): Promise<TableResponse> {
    const response = await api.post<TableResponse>('/tables', data);
    return response.data;
  },

  async update(id: string, data: UpdateTableRequest): Promise<TableResponse> {
    const response = await api.put<TableResponse>(`/tables/${id}`, data);
    return response.data;
  },

  async delete(id: string): Promise<void> {
    await api.delete(`/tables/${id}`);
  },

  async updateStatus(id: string, status: TableStatus): Promise<TableResponse> {
    const response = await api.patch<TableResponse>(`/tables/${id}/status`, { status });
    return response.data;
  },

  async occupyTable(id: string, data: OccupyTableRequest = {}): Promise<TableResponse> {
    const response = await api.post<TableResponse>(`/tables/${id}/occupy`, data);
    return response.data;
  },

  async releaseTable(id: string, data: ReleaseTableRequest = {}): Promise<TableResponse> {
    const response = await api.post<TableResponse>(`/tables/${id}/release`, data);
    return response.data;
  },

  async markClean(id: string): Promise<TableResponse> {
    const response = await api.post<TableResponse>(`/tables/${id}/mark-clean`);
    return response.data;
  },

  async markForCleaning(id: string): Promise<TableResponse> {
    const response = await api.post<TableResponse>(`/tables/${id}/mark-cleaning`);
    return response.data;
  },

  async startSession(id: string): Promise<TableResponse> {
    const response = await api.post<TableResponse>(`/tables/${id}/session`);
    return response.data;
  },

  async endSession(id: string): Promise<TableResponse> {
    const response = await api.delete<TableResponse>(`/tables/${id}/session`);
    return response.data;
  },

  async getSessions(id: string, limit = 20): Promise<SessionsResponse> {
    const response = await api.get<SessionsResponse>(`/tables/${id}/sessions?limit=${limit}`);
    return response.data;
  },

  async getStats(restaurantId?: string): Promise<OccupancyStats> {
    const params = new URLSearchParams();
    if (restaurantId) {
      params.append('restaurant_id', restaurantId);
    }
    const query = params.toString() ? `?${params.toString()}` : '';
    const response = await api.get<{ stats: OccupancyStats }>(`/tables/stats${query}`);
    return response.data.stats;
  },

  async getByQRCode(code: string): Promise<TableResponse> {
    const response = await api.get<TableResponse>(`/tables/qr/${code}`);
    return response.data;
  },

  async downloadQRCode(tableId: string, size?: number): Promise<void> {
    const params = new URLSearchParams();
    if (size) {
      params.append('size', size.toString());
    }

    const response = await api.get(`/tables/${tableId}/qrcode?${params.toString()}`, {
      responseType: 'blob',
    });

    const blob = new Blob([response.data], { type: 'image/png' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;

    const contentDisposition = response.headers['content-disposition'] as string | undefined;
    let filename = 'qrcode.png';
    if (contentDisposition) {
      const match = contentDisposition.match(/filename=([^;]+)/);
      if (match) {
        filename = (match[1] ?? '').trim();
      }
    }

    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  async listWaiterRequests(
    restaurantId: string,
    status?: string
  ): Promise<WaiterRequestResponse[]> {
    const params = new URLSearchParams();
    if (status) {
      params.append('status', status);
    }
    const response = await api.get<{ requests: WaiterRequestResponse[] }>(
      `/restaurants/${restaurantId}/waiter-requests?${params.toString()}`
    );
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    return response.data.requests ?? [];
  },

  async acknowledgeWaiterRequest(id: string): Promise<void> {
    await api.patch(`/waiter-requests/${id}/acknowledge`);
  },

  async completeWaiterRequest(id: string): Promise<void> {
    await api.patch(`/waiter-requests/${id}/complete`);
  },

  async downloadAllQRCodes(restaurantId: string, size?: number): Promise<void> {
    const params = new URLSearchParams();
    if (size) {
      params.append('size', size.toString());
    }

    const response = await api.get(`/restaurants/${restaurantId}/qrcodes?${params.toString()}`, {
      responseType: 'blob',
    });

    const blob = new Blob([response.data], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;

    const contentDispositionZip = response.headers['content-disposition'] as string | undefined;
    let filename = 'qr-codes.zip';
    if (contentDispositionZip) {
      const match = contentDispositionZip.match(/filename=([^;]+)/);
      if (match) {
        filename = (match[1] ?? '').trim();
      }
    }

    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
};

export default tableService;
