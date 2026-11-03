import Lenis from "lenis";
import { useEffect, useState, type RefObject } from "react";

// Hooks behind the welcome page's motion kit (components/Motion.tsx).

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Lenis smooth scrolling for the lifetime of the calling page. */
export function useSmoothScroll() {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const lenis = new Lenis({ duration: 1.15, easing: (t) => 1 - Math.pow(1 - t, 4) });
    let frame = requestAnimationFrame(function loop(time) {
      lenis.raf(time);
      frame = requestAnimationFrame(loop);
    });
    return () => {
      cancelAnimationFrame(frame);
      lenis.destroy();
    };
  }, []);
}

/** True once the element has entered the viewport (never flips back). */
export function useInView<T extends Element>(ref: RefObject<T | null>, rootMargin = "0px 0px -12% 0px") {
  const [inView, setInView] = useState(() => !("IntersectionObserver" in window));
  useEffect(() => {
    const node = ref.current;
    if (!node || inView) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setInView(true);
        observer.disconnect();
      }
    }, { rootMargin });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, rootMargin, inView]);
  return inView;
}

/** Moves an element against the scroll for a slow parallax drift. */
export function useParallax<T extends HTMLElement>(ref: RefObject<T | null>, factor = 0.25) {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const node = ref.current;
      // Past the first screen and a half the element is long out of view; leave it where it is.
      if (node && window.scrollY < window.innerHeight * 1.5) node.style.transform = `translate3d(0, ${window.scrollY * factor}px, 0) scale(${1 + Math.min(window.scrollY, 900) / 9000})`;
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [ref, factor]);
}

/** Sets --drift on the element: 0 at the top of the page, 1 once the first screen is scrolled away. */
export function useScrollDrift<T extends HTMLElement>(ref: RefObject<T | null>) {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const node = ref.current;
      if (node && window.scrollY < window.innerHeight * 1.5) {
        node.style.setProperty("--drift", String(Math.min(1, window.scrollY / window.innerHeight)));
      }
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [ref]);
}
