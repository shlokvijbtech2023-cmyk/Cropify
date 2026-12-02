import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";

interface LandingOverlayProps {
  onDismiss: () => void;
}

function cornerWeight(dx: number, dy: number): string {
  return Math.max(0.18, 1 - Math.hypot(dx, dy) * 0.85).toFixed(3);
}

/**
 * Full-viewport intro overlay pairing the barren and lush Cropify island artwork.
 * Hovering with the botanical leaf cursor opens a thick spotlight portal into the
 * thriving digitalized farm underneath; clicking "Digitalize your farm" blooms
 * the transformation and reveals the main landing page.
 */
export function LandingOverlay({ onDismiss }: LandingOverlayProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const artworkRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const prevXRef = useRef<number | null>(null);
  const tiltResetTimerRef = useRef<number | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const dismissTimerRef = useRef<number | null>(null);
  const isBloomingRef = useRef(false);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const [isBlooming, setIsBlooming] = useState(false);
  const [isFading, setIsFading] = useState(false);

  const updatePointerCoordinates = useCallback((clientX: number, clientY: number) => {
    const root = overlayRef.current;
    const artwork = artworkRef.current;
    if (!root || !artwork) return;

    const rect = artwork.getBoundingClientRect();
    const stageX = clientX - rect.left;
    const stageY = clientY - rect.top;

    root.style.setProperty("--cursor-x", `${clientX}px`);
    root.style.setProperty("--cursor-y", `${clientY}px`);
    root.style.setProperty("--stage-x", `${stageX}px`);
    root.style.setProperty("--stage-y", `${stageY}px`);

    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const nx = Math.max(0, Math.min(1, clientX / vw));
    const ny = Math.max(0, Math.min(1, clientY / vh));
    root.style.setProperty("--corner-tl", cornerWeight(nx, ny));
    root.style.setProperty("--corner-tr", cornerWeight(1 - nx, ny));
    root.style.setProperty("--corner-bl", cornerWeight(nx, 1 - ny));
    root.style.setProperty("--corner-br", cornerWeight(1 - nx, 1 - ny));

    const prevX = prevXRef.current;
    prevXRef.current = clientX;
    if (prevX !== null) {
      const dx = clientX - prevX;
      const tilt = Math.max(-28, Math.min(14, dx * 1.15 - 14));
      root.style.setProperty("--cursor-tilt", `${tilt.toFixed(1)}deg`);
    }

    if (tiltResetTimerRef.current !== null) {
      window.clearTimeout(tiltResetTimerRef.current);
    }
    tiltResetTimerRef.current = window.setTimeout(() => {
      overlayRef.current?.style.setProperty("--cursor-tilt", "-14deg");
    }, 120);

    root.setAttribute("data-revealing", "true");
    root.setAttribute("data-pointer-active", "true");
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (isBlooming) return;
      updatePointerCoordinates(e.clientX, e.clientY);
    },
    [isBlooming, updatePointerCoordinates],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (isBlooming) return;
      updatePointerCoordinates(e.clientX, e.clientY);
    },
    [isBlooming, updatePointerCoordinates],
  );

  const handlePointerLeave = useCallback(() => {
    if (isBlooming) return;
    const root = overlayRef.current;
    if (!root) return;
    root.setAttribute("data-revealing", "false");
    root.setAttribute("data-pointer-active", "false");
    root.style.setProperty("--corner-tl", "0.35");
    root.style.setProperty("--corner-tr", "0.35");
    root.style.setProperty("--corner-bl", "0.35");
    root.style.setProperty("--corner-br", "0.35");
    prevXRef.current = null;
  }, [isBlooming]);

  const handleCtaEnter = useCallback(() => {
    overlayRef.current?.setAttribute("data-over-cta", "true");
  }, []);

  const handleCtaLeave = useCallback(() => {
    overlayRef.current?.setAttribute("data-over-cta", "false");
  }, []);

  const handleDigitalize = useCallback(() => {
    if (isBloomingRef.current) return;
    isBloomingRef.current = true;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      onDismissRef.current();
      return;
    }

    setIsBlooming(true);
    overlayRef.current?.setAttribute("data-blooming", "true");

    // Expand the lush spotlight across the island, then fade the overlay out cleanly.
    fadeTimerRef.current = window.setTimeout(() => {
      setIsFading(true);
    }, 340);

    dismissTimerRef.current = window.setTimeout(() => {
      onDismissRef.current();
    }, 660);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      videoRef.current?.pause();
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleDigitalize();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (tiltResetTimerRef.current !== null) window.clearTimeout(tiltResetTimerRef.current);
      if (fadeTimerRef.current !== null) window.clearTimeout(fadeTimerRef.current);
      if (dismissTimerRef.current !== null) window.clearTimeout(dismissTimerRef.current);
    };
  }, [handleDigitalize]);

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Cropify farm digitalization preview"
      data-revealing="false"
      data-pointer-active="false"
      data-over-cta="false"
      data-blooming={isBlooming ? "true" : "false"}
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerLeave={handlePointerLeave}
      className={`cropify-overlay-root fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-[#fdf4eb] px-4 py-6 transition-opacity duration-300 ease-out sm:px-8 ${
        isFading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* Subtle olive-green rinse along the viewport corners that responds to leaf movement */}
      <div aria-hidden="true" className="cropify-screen-tinge pointer-events-none fixed inset-0" />

      {/* Centered 16:9 overlaid artwork stage; height-clamped so the CTA below never overlaps image text */}
      <div
        ref={artworkRef}
        className="cropify-artwork-frame relative z-10 aspect-video shrink-0 select-none"
        style={{
          width: "min(90vw, 996px, calc((100dvh - 10.5rem) * 16 / 9))",
        }}
      >
        <img
          src="/landing/cropify-barren.jpg"
          alt="Cropify — barren farmland before digitalization; move your pointer over the scene to preview thriving precision agriculture"
          className="block h-full w-full object-contain select-none"
          draggable={false}
          fetchPriority="high"
        />

        <div
          aria-hidden="true"
          className="cropify-lush-reveal pointer-events-none absolute inset-0 overflow-hidden"
        >
          <video
            ref={videoRef}
            src="/landing/cropify-lush.mp4"
            poster="/landing/cropify-lush.jpg"
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            className="block h-full w-full object-contain select-none"
          />
        </div>
      </div>

      {/* CTA placed cleanly below the artwork stage so it never overlaps the image tagline */}
      <div className="relative z-10 mt-3 flex shrink-0 flex-col items-center sm:mt-5">
        <button
          type="button"
          onClick={handleDigitalize}
          onPointerEnter={handleCtaEnter}
          onPointerLeave={handleCtaLeave}
          disabled={isBlooming}
          className="group inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full bg-forest py-2.5 pr-2.5 pl-6 font-display text-sm font-semibold tracking-[0.06em] text-[#fdf8f1] uppercase shadow-[0_14px_32px_-12px_rgba(18,53,42,0.55)] transition-[transform,box-shadow,background-color] duration-150 ease-out hover:-translate-y-0.5 hover:bg-forest-2 hover:shadow-[0_18px_36px_-12px_rgba(18,53,42,0.65)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest disabled:pointer-events-none"
        >
          Digitalize your farm
          <span className="flex size-8 items-center justify-center rounded-full bg-leaf text-ink transition-transform duration-150 ease-out group-hover:translate-x-0.5">
            <ArrowRight className="size-4" aria-hidden="true" />
          </span>
        </button>
      </div>

      {/* Botanical leaf cursor for fine pointer devices */}
      <div
        aria-hidden="true"
        className="cropify-leaf-cursor pointer-events-none fixed top-0 left-0 z-[70]"
      >
        <svg
          width="42"
          height="42"
          viewBox="0 0 42 42"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="drop-shadow-[0_6px_10px_rgba(18,53,42,0.28)]"
        >
          {/* Pointed leaf blade anchored near top-left tip (5, 4) */}
          <path
            d="M5 4C16 4 31 10 35 24C37.5 32 32 37 24 35C11 32 5 17 5 4Z"
            fill="url(#cropify-leaf-blade)"
            stroke="#12352a"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          {/* Midrib & delicate botanical veins */}
          <path
            d="M6.5 5.5C15 14 23.5 23 32.5 32.5"
            stroke="#d9ef7a"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M14.5 14C19 13 22.5 13.5 25.5 15.5M20 20C24.5 19.5 28 20.5 30.5 22.5M14.5 14C13 18.5 13.5 22.5 15.5 25.5M20 20C19 24.5 20 28 22.5 30.5"
            stroke="#d9ef7a"
            strokeWidth="1"
            strokeLinecap="round"
            strokeOpacity="0.72"
          />
          {/* Short petiole stem at tail */}
          <path d="M32.5 32.5L38 38" stroke="#1f5a3c" strokeWidth="2" strokeLinecap="round" />
          <defs>
            <linearGradient
              id="cropify-leaf-blade"
              x1="5"
              y1="4"
              x2="35"
              y2="35"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#65a844" />
              <stop offset="55%" stopColor="#2c7a47" />
              <stop offset="100%" stopColor="#16462e" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    </div>
  );
}
