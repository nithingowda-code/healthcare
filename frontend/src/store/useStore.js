import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import apiClient from '../api/apiClient'

const createQueueItem = (payload) => ({
  id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
  createdAt: new Date().toISOString(),
  payload,
})

const useStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      language: 'en',
      isRuralMode: false,
      isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
      lastAnalysis: null,
      pendingSubmissions: [],

      setAuth: ({ user, token }) => {
        if (token) {
          localStorage.setItem('medifirst_token', token)
        }
        set({
          user,
          token,
          isAuthenticated: Boolean(user && token),
        })
      },

      clearAuth: () => {
        localStorage.removeItem('medifirst_token')
        set({
          user: null,
          token: null,
          isAuthenticated: false,
        })
      },

      setUser: (user) => set({ user, isAuthenticated: Boolean(user) }),
      logout: () => get().clearAuth(),
      setLanguage: (language) => set({ language }),
      toggleRuralMode: () => set((state) => ({ isRuralMode: !state.isRuralMode })),
      setOffline: (status) => set({ isOffline: status }),
      setLastAnalysis: (lastAnalysis) => set({ lastAnalysis }),
      setPendingSubmissions: (pendingSubmissions) => set({ pendingSubmissions }),
      queuePendingSubmission: (payload) =>
        set((state) => ({ pendingSubmissions: [...state.pendingSubmissions, createQueueItem(payload)] })),
      removePendingSubmission: (id) =>
        set((state) => ({ pendingSubmissions: state.pendingSubmissions.filter((item) => item.id !== id) })),
      clearPendingSubmissions: () => set({ pendingSubmissions: [] }),

      syncPendingSubmissions: async () => {
        const { pendingSubmissions } = get()
        if (!pendingSubmissions.length || !navigator.onLine) {
          return { synced: [], count: 0 }
        }
        const response = await apiClient.post('/rural/sync', {
          items: pendingSubmissions.map((item) => item.payload),
        })
        set({ pendingSubmissions: [] })
        return response.data
      },
    }),
    {
      name: 'medifirst-ui-state',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
        language: state.language,
        isRuralMode: state.isRuralMode,
        lastAnalysis: state.lastAnalysis,
        pendingSubmissions: state.pendingSubmissions,
      }),
    },
  ),
)

export default useStore
