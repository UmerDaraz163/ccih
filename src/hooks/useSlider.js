// src/hooks/useSlider.js
// Reusable auto-playing slider hook

import { useState, useEffect, useCallback } from "react";

/**
 * @param {number} total        - Total number of slides
 * @param {number} intervalMs   - Auto-play interval in milliseconds (default 5000)
 * @returns {{ current, next, prev, goTo }}
 */
function useSlider(total, intervalMs = 5000) {
  const [current, setCurrent] = useState(0);

  const next = useCallback(() => {
    setCurrent((c) => (c + 1) % total);
  }, [total]);

  const prev = useCallback(() => {
    setCurrent((c) => (c - 1 + total) % total);
  }, [total]);

  const goTo = useCallback((index) => {
    setCurrent(index);
  }, []);

  useEffect(() => {
    const timer = setInterval(next, intervalMs);
    return () => clearInterval(timer);
  }, [next, intervalMs]);

  return { current, next, prev, goTo };
}

export default useSlider;
