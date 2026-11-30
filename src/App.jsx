import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import MetaCapiTracker from './components/MetaCapiTracker.jsx';
import ScrollToTop from './components/ScrollToTop.jsx';

const OptInPage = lazy(() => import('./funnel/pages.jsx').then((m) => ({ default: m.OptInPage })));
const TrainingPage = lazy(() => import('./funnel/pages.jsx').then((m) => ({ default: m.TrainingPage })));
const BookingPage = lazy(() => import('./pages/BookingPage.jsx'));
const PostBookingPage = lazy(() => import('./pages/PostBookingPage.jsx'));

export default function App() {
  return (
    <div className="app">
      <ScrollToTop />
      <MetaCapiTracker />
      <Suspense fallback={<div className="route-fallback">Loading…</div>}>
        <Routes>
          {/* Stage 1: pre-VSL + opt-in */}
          <Route path="/" element={<OptInPage />} />
          {/* Stage 2: full VSL + application */}
          <Route path="/training" element={<TrainingPage />} />
          <Route path="/booking" element={<BookingPage />} />
          <Route path="/post-booking" element={<PostBookingPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </div>
  );
}
