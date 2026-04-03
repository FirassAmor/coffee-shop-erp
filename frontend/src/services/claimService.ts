import { fetcher, poster, patcher, deleter } from '@/services/api';
import type {
  Claim,
  ClaimListResponse,
  ClaimStats,
  ClaimStatus,
  ClaimType,
  ClaimCategory,
  ClaimPriority,
  ClaimResponseItem,
} from '@/types';

interface ListParams {
  restaurantId: string;
  status?: ClaimStatus;
  priority?: ClaimPriority;
  claimType?: ClaimType;
  category?: ClaimCategory;
  search?: string;
  limit?: number;
  offset?: number;
}

interface CreateClaimInput {
  restaurantId: string;
  orderId?: string;
  menuItemId?: string;
  menuItemName?: string;
  claimType: ClaimType;
  category: ClaimCategory;
  priority?: ClaimPriority;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  title: string;
  description: string;
  images?: string[];
}

export const claimService = {
  list: async (params: ListParams): Promise<ClaimListResponse> => {
    const query = new URLSearchParams();
    query.set('restaurant_id', params.restaurantId);
    if (params.status) {
      query.set('status', params.status);
    }
    if (params.priority) {
      query.set('priority', params.priority);
    }
    if (params.claimType) {
      query.set('claimType', params.claimType);
    }
    if (params.category) {
      query.set('category', params.category);
    }
    if (params.search) {
      query.set('search', params.search);
    }
    if (params.limit) {
      query.set('limit', String(params.limit));
    }
    if (params.offset) {
      query.set('offset', String(params.offset));
    }

    return fetcher<ClaimListResponse>(`/claims?${query.toString()}`);
  },

  getById: async (id: string): Promise<Claim> => {
    const data = await fetcher<{ claim: Claim }>(`/claims/${id}`);
    return data.claim;
  },

  create: async (input: CreateClaimInput): Promise<Claim> => {
    const data = await poster<{ claim: Claim }, CreateClaimInput>('/claims', input);
    return data.claim;
  },

  updateStatus: async (id: string, status: ClaimStatus): Promise<void> => {
    await patcher(`/claims/${id}/status`, { status });
  },

  assign: async (id: string, userId: string): Promise<void> => {
    await poster(`/claims/${id}/assign`, { userId });
  },

  resolve: async (id: string, notes: string): Promise<void> => {
    await poster(`/claims/${id}/resolve`, { notes });
  },

  addResponse: async (
    claimId: string,
    message: string,
    isInternal: boolean
  ): Promise<ClaimResponseItem> => {
    const data = await poster<{ response: ClaimResponseItem }>(`/claims/${claimId}/responses`, {
      message,
      isInternal,
    });
    return data.response;
  },

  delete: async (id: string): Promise<void> => {
    await deleter(`/claims/${id}`);
  },

  getStats: async (restaurantId: string): Promise<ClaimStats> => {
    const data = await fetcher<{ stats: ClaimStats }>(
      `/claims/stats?restaurant_id=${restaurantId}`
    );
    return data.stats;
  },
};
