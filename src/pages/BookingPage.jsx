import { useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import CalendlyEmbed from '../components/CalendlyEmbed.jsx';
import Footer from '../components/Footer.jsx';
import Header from '../components/Header.jsx';
import ScrollingBanner from '../components/ScrollingBanner.jsx';
import { BOOKING_VIEW, recordCallScheduled } from '../lib/booking';
import { trackEventOnce } from '../lib/sweep';

export default function BookingPage() {
  const navigate = useNavigate();

  useEffect(() => {
    // Lead now fires on the opt-in (stage 1); the booking page only tracks the view.
    trackEventOnce(BOOKING_VIEW, { page_id: 'booking' });
  }, []);

  const handleScheduled = useCallback(() => {
    recordCallScheduled('booking');
    navigate('/post-booking', { replace: true });
  }, [navigate]);

  return (
    <>
      <Header showHero={false} />
      <main className="page page-wide">
        <section className="booking-intro">
          <p className="kicker">You qualified</p>
          <h1 className="page-title">Book your 1-on-1 strategy call</h1>
          <p className="page-lead">
            Pick a time that works. This call is where we map a system around your actual schedule — not a
            generic plan you already know won&apos;t stick.
          </p>
        </section>
        <CalendlyEmbed onScheduled={handleScheduled} />
      </main>
      <ScrollingBanner />
      <Footer />
    </>
  );
}
