import { lazy, Suspense, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import Providers from './providers';
import ProtectedRoute from '@/components/ProtectedRoute';
import { AppFrame } from '@/components/navbar';
import { readTheme, type Theme } from '@/lib/preferences';

const HomePage = lazy(() => import('@/pages/HomePage'));
const LoginPage = lazy(() => import('@/pages/LoginPage'));
const AuthCallbackPage = lazy(() => import('@/pages/AuthCallbackPage'));
const F1Page = lazy(() => import('@/pages/F1Page'));
const FinancePage = lazy(() => import('@/pages/FinancePage'));
const GamingPage = lazy(() => import('@/pages/GamingPage'));
const MediaPage = lazy(() => import('@/pages/MediaPage'));
const NotesPage = lazy(() => import('@/pages/NotesPage'));
const NotificationsPage = lazy(() => import('@/pages/NotificationsPage'));
const ReadingPage = lazy(() => import('@/pages/ReadingPage'));
const BookDetailPage = lazy(() => import('@/pages/BookDetailPage'));
const SportsPage = lazy(() => import('@/pages/SportsPage'));
const SportsFavoritesPage = lazy(() => import('@/pages/SportsFavoritesPage'));
const TravelPage = lazy(() => import('@/pages/TravelPage'));
const TripDetailPage = lazy(() => import('@/pages/TripDetailPage'));

export default function App() {
  const [theme, setTheme] = useState<Theme>(readTheme);
  return (
    <Providers>
      <BrowserRouter>
        <div className="min-h-screen">
          <ProtectedRoute>
            <AppFrame theme={theme} setTheme={setTheme}>
            <Suspense fallback={<p role="status" className="p-6 text-zinc-400">Carregando página…</p>}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/auth/callback" element={<AuthCallbackPage />} />
              <Route path="/f1" element={<F1Page />} />
              <Route path="/finance" element={<FinancePage />} />
              <Route path="/gaming" element={<GamingPage />} />
              <Route path="/media" element={<MediaPage />} />
              <Route path="/notes" element={<NotesPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/reading" element={<ReadingPage />} />
              <Route path="/reading/:id" element={<BookDetailPage />} />
              <Route path="/sports" element={<SportsPage />} />
              <Route path="/sports/favoritos" element={<SportsFavoritesPage />} />
              <Route path="/travel" element={<TravelPage />} />
              <Route path="/travel/:id" element={<TripDetailPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </Suspense>
            </AppFrame>
          </ProtectedRoute>
          <Toaster theme={theme === "light" ? "light" : "dark"} richColors position="top-right" />
        </div>
      </BrowserRouter>
    </Providers>
  );
}
