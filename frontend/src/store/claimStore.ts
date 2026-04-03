import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { claimService } from '@/services/claimService';
import type {
  Claim,
  ClaimStats,
  ClaimStatus,
  ClaimType,
  ClaimCategory,
  ClaimPriority,
} from '@/types';

interface ClaimState {
  claims: Claim[];
  selectedClaim: Claim | null;
  stats: ClaimStats | null;
  total: number;
  loading: boolean;
  error: string | null;

  // Filters
  statusFilter: ClaimStatus | '';
  priorityFilter: ClaimPriority | '';
  typeFilter: ClaimType | '';
  categoryFilter: ClaimCategory | '';
  search: string;
  page: number;
  pageSize: number;

  // Actions
  fetchClaims: (restaurantId: string) => Promise<void>;
  fetchClaimById: (id: string) => Promise<void>;
  fetchStats: (restaurantId: string) => Promise<void>;
  submitClaim: (data: {
    restaurantId: string;
    orderId?: string;
    menuItemId?: string;
    menuItemName?: string;
    claimType: ClaimType;
    category: ClaimCategory;
    title: string;
    description: string;
    customerName?: string;
    customerEmail?: string;
    customerPhone?: string;
    images?: string[];
  }) => Promise<Claim>;
  updateStatus: (id: string, status: ClaimStatus) => Promise<void>;
  assign: (id: string, userId: string) => Promise<void>;
  resolve: (id: string, notes: string) => Promise<void>;
  addResponse: (claimId: string, message: string, isInternal: boolean) => Promise<void>;
  deleteClaim: (id: string) => Promise<void>;
  setStatusFilter: (status: ClaimStatus | '') => void;
  setPriorityFilter: (priority: ClaimPriority | '') => void;
  setTypeFilter: (type: ClaimType | '') => void;
  setCategoryFilter: (category: ClaimCategory | '') => void;
  setSearch: (search: string) => void;
  setPage: (page: number) => void;
  clearSelectedClaim: () => void;
}

export const useClaimStore = create<ClaimState>()(
  devtools(
    (set, get) => ({
      claims: [],
      selectedClaim: null,
      stats: null,
      total: 0,
      loading: false,
      error: null,

      statusFilter: '',
      priorityFilter: '',
      typeFilter: '',
      categoryFilter: '',
      search: '',
      page: 0,
      pageSize: 20,

      fetchClaims: async (restaurantId: string) => {
        try {
          set({ loading: true, error: null });
          const {
            statusFilter,
            priorityFilter,
            typeFilter,
            categoryFilter,
            search,
            page,
            pageSize,
          } = get();
          const data = await claimService.list({
            restaurantId,
            status: statusFilter || undefined,
            priority: priorityFilter || undefined,
            claimType: typeFilter || undefined,
            category: categoryFilter || undefined,
            search: search || undefined,
            limit: pageSize,
            offset: page * pageSize,
          });
          set({ claims: data.claims, total: data.total, loading: false });
        } catch (error) {
          set({ error: (error as Error).message, loading: false });
        }
      },

      fetchClaimById: async (id: string) => {
        try {
          set({ loading: true, error: null });
          const claim = await claimService.getById(id);
          set({ selectedClaim: claim, loading: false });
        } catch (error) {
          set({ error: (error as Error).message, loading: false });
        }
      },

      fetchStats: async (restaurantId: string) => {
        try {
          const stats = await claimService.getStats(restaurantId);
          set({ stats });
        } catch (error) {
          console.error('Failed to fetch claim stats:', error);
        }
      },

      submitClaim: async (data) => {
        const claim = await claimService.create(data);
        return claim;
      },

      updateStatus: async (id: string, status: ClaimStatus) => {
        const prev = get().claims;
        set({
          claims: prev.map((c) => (c.id === id ? { ...c, status } : c)),
        });
        try {
          await claimService.updateStatus(id, status);
        } catch (error) {
          set({ claims: prev });
          throw error;
        }
      },

      assign: async (id: string, userId: string) => {
        await claimService.assign(id, userId);
        const claim = await claimService.getById(id);
        set((state) => ({
          claims: state.claims.map((c) => (c.id === id ? claim : c)),
          selectedClaim: state.selectedClaim?.id === id ? claim : state.selectedClaim,
        }));
      },

      resolve: async (id: string, notes: string) => {
        await claimService.resolve(id, notes);
        set((state) => ({
          claims: state.claims.map((c) =>
            c.id === id ? { ...c, status: 'RESOLVED' as ClaimStatus } : c
          ),
          selectedClaim:
            state.selectedClaim?.id === id
              ? {
                  ...state.selectedClaim,
                  status: 'RESOLVED' as ClaimStatus,
                  resolutionNotes: notes,
                }
              : state.selectedClaim,
        }));
      },

      addResponse: async (claimId: string, message: string, isInternal: boolean) => {
        const response = await claimService.addResponse(claimId, message, isInternal);
        set((state) => ({
          selectedClaim:
            state.selectedClaim?.id === claimId
              ? {
                  ...state.selectedClaim,
                  responses: [...(state.selectedClaim.responses ?? []), response],
                }
              : state.selectedClaim,
        }));
      },

      deleteClaim: async (id: string) => {
        const prev = get().claims;
        set({ claims: prev.filter((c) => c.id !== id) });
        try {
          await claimService.delete(id);
        } catch (error) {
          set({ claims: prev });
          throw error;
        }
      },

      setStatusFilter: (status) => {
        set({ statusFilter: status, page: 0 });
      },
      setPriorityFilter: (priority) => {
        set({ priorityFilter: priority, page: 0 });
      },
      setTypeFilter: (type) => {
        set({ typeFilter: type, page: 0 });
      },
      setCategoryFilter: (category) => {
        set({ categoryFilter: category, page: 0 });
      },
      setSearch: (search) => {
        set({ search, page: 0 });
      },
      setPage: (page) => {
        set({ page });
      },
      clearSelectedClaim: () => {
        set({ selectedClaim: null });
      },
    }),
    { name: 'claim-store' }
  )
);
