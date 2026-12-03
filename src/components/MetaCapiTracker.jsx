import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { generateEventId, trackPixel } from '../lib/meta';

/**
 * One Meta PageView per page, browser pixel only (no Conversions API copy).
 * index.html sends the PageView for the page the visitor lands on; this sends
 * one for each in-app page change after that (opt-in → training → post-booking).
 */
export default function MetaPageViews() {
  const { pathname } = useLocation();
  const lastPath = useRef(null);

  useEffect(() => {
    if (lastPath.current === pathname) return;
    const isLanding = lastPath.current === null;
    lastPath.current = pathname;
    if (isLanding) return;
    trackPixel('PageView', {}, generateEventId('pv'));
  }, [pathname]);

  return null;
}
