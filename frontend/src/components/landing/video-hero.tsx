"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function VideoHero({ children }: { children: ReactNode }) {
  const section = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const hero = section.current!;
    const film = video.current!;
    const motion = matchMedia(
      "(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    let target: number | null = null;
    let frame = 0;
    let previous = 0;
    let time = 0;
    let panX = 0;
    let panY = 0;
    let targetX = 0;
    let targetY = 0;

    function schedule() {
      if (!frame && motion.matches && !document.hidden)
        frame = requestAnimationFrame(scrub);
    }

    function scrub(now: number) {
      frame = 0;
      const elapsed = previous
        ? Math.min((now - previous) / 1000, 0.05)
        : 1 / 60;
      previous = now;
      const ease = 1 - Math.exp(-6 * elapsed);
      panX += (targetX - panX) * ease;
      panY += (targetY - panY) * ease;
      const panning =
        Math.abs(targetX - panX) > 0.01 || Math.abs(targetY - panY) > 0.01;
      if (!panning) {
        panX = targetX;
        panY = targetY;
      }
      hero.style.setProperty("--pan-x", `${panX.toFixed(3)}px`);
      hero.style.setProperty("--pan-y", `${panY.toFixed(3)}px`);

      let scrubbing = false;
      if (target !== null && film.readyState >= 2 && !film.error) {
        const destination = target * Math.max(0, film.duration - 1 / 60);
        const gap = destination - time;
        // Keep a continuous animation clock independent of asynchronous decoding.
        time += Math.sign(gap) * Math.min(Math.abs(gap) * ease, 1.25 * elapsed);
        if (Math.abs(destination - time) < 1 / 240) time = destination;
        // Present whole frames and allow only one outstanding seek.
        const nextTime = Math.round(time * 60) / 60;
        if (!film.seeking && Math.abs(nextTime - film.currentTime) >= 1 / 120)
          film.currentTime = nextTime;
        scrubbing = time !== destination || film.seeking;
      }

      if (panning || scrubbing) schedule();
      else previous = 0;
    }

    function move(event: PointerEvent) {
      if (!motion.matches || event.pointerType !== "mouse" || film.error)
        return;
      const bounds = hero.getBoundingClientRect();
      target = Math.min(
        1,
        Math.max(0, (event.clientX - bounds.left) / bounds.width),
      );
      const y = (event.clientY - bounds.top) / bounds.height;
      targetX = (0.5 - target) * 20;
      targetY = (0.5 - Math.min(1, Math.max(0, y))) * 14;
      schedule();
    }

    function leave() {
      target = null;
      time = film.currentTime;
      targetX = 0;
      targetY = 0;
      schedule();
    }

    function stop() {
      target = null;
      time = film.currentTime;
      panX = panY = targetX = targetY = 0;
      previous = 0;
      cancelAnimationFrame(frame);
      frame = 0;
      hero.style.removeProperty("--pan-x");
      hero.style.removeProperty("--pan-y");
    }

    function updatePreference() {
      stop();
      if (!motion.matches && film.hasAttribute("src")) {
        film.removeAttribute("src");
        film.load();
        time = 0;
      } else if (motion.matches && !film.hasAttribute("src")) {
        // This 60 fps, intra-only version of hh.mp4 makes reverse seeks inexpensive.
        // Preload it before the first pointer movement.
        film.src = "/hero-scrub.mp4";
        time = 0;
      }
    }

    function visibility() {
      if (document.hidden) stop();
    }

    updatePreference();
    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", leave);
    film.addEventListener("loadeddata", schedule);
    film.addEventListener("seeked", schedule);
    motion.addEventListener("change", updatePreference);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      stop();
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", leave);
      film.removeEventListener("loadeddata", schedule);
      film.removeEventListener("seeked", schedule);
      motion.removeEventListener("change", updatePreference);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  return (
    <section ref={section} className="landing-hero">
      <div className="hero-film" aria-hidden="true">
        <video
          ref={video}
          poster="/hero-hh.webp"
          preload="auto"
          muted
          playsInline
          disablePictureInPicture
        />
      </div>
      {children}
    </section>
  );
}
