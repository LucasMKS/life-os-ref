import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useAuthStore } from '@/lib/authStore';

export default function Providers({ children }: { children: React.ReactNode }) {
  const userId = useAuthStore((state) => state.userId);
  const queryClient = useMemo(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60, // 1 minuto de cache padrão para navegação fluida sem refetches contínuos
            gcTime: userId ? 1000 * 60 * 10 : 0, // Só retenha resultados na sessão autenticada.
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      }),
    [userId],
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}
