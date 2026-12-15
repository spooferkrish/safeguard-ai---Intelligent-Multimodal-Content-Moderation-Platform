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

    function schedule() {
      if (
        !frame &&
        target !== null &&
        Number.isFinite(film.duration) &&
        !film.seeking
      ) {
        frame = requestAnimationFrame(scrub);
      }
    }

    function scrub(now: number) {
      frame = 0;
      if (target === null || film.seeking) return;
      const elapsed = previous
        ? Math.min((now - previous) / 1000, 0.1)
        : 1 / 60;
      previous = now;
      const destination = target * Math.max(0, film.duration - 1 / 30);
      const gap = destination - film.currentTime;
      if (Math.abs(gap) < 0.001) return;
      // Wait for each seek to finish so fast pointer events never overwhelm the decoder.
      const step = Math.min(
        Math.abs(gap) * (1 - Math.exp(-4 * elapsed)),
        1.5 * elapsed,
      );
      film.currentTime =
        Math.abs(gap) < 0.02
          ? destination
          : film.currentTime + Math.sign(gap) * step;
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
      hero.style.setProperty("--pan-x", `${(0.5 - target) * 20}px`);
      hero.style.setProperty("--pan-y", `${(0.5 - y) * 14}px`);
      if (!film.hasAttribute("src")) film.src = "/hh.mp4";
      schedule();
    }

    function stop() {
      target = null;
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
      }
    }

    hero.addEventListener("pointermove", move);
    hero.addEventListener("pointerleave", stop);
    film.addEventListener("loadeddata", schedule);
    film.addEventListener("seeked", schedule);
    motion.addEventListener("change", updatePreference);
    return () => {
      stop();
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", stop);
      film.removeEventListener("loadeddata", schedule);
      film.removeEventListener("seeked", schedule);
      motion.removeEventListener("change", updatePreference);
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
