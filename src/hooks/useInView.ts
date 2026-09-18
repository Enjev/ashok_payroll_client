import { useState, useEffect, useRef } from "react";

interface UseInViewOptions {
  rootMargin?: string;
  threshold?: number;
  triggerOnce?: boolean;
}

/**
 * Helper to find the nearest scrollable parent element.
 */
function getScrollParent(node: HTMLElement | null): HTMLElement | null {
  if (!node) return null;
  let parent = node.parentElement;
  while (parent) {
    const { overflowY } = window.getComputedStyle(parent);
    if (overflowY === "auto" || overflowY === "scroll") {
      return parent;
    }
    parent = parent.parentElement;
  }
  return null;
}

/**
 * Custom hook to detect when an element enters the visible viewport or scroll container.
 * Automatically detects nested scroll containers like .main-content-area.
 */
export function useInView<T extends HTMLElement = HTMLDivElement>(
  options: UseInViewOptions = {}
) {
  const {
    rootMargin = "80px 0px",
    threshold = 0.05,
    triggerOnce = true,
  } = options;

  const [isInView, setIsInView] = useState(false);
  const ref = useRef<T | null>(null);

  useEffect(() => {
    if (isInView && triggerOnce) return;

    const el = ref.current;
    if (!el) return;

    const scrollParent = getScrollParent(el);

    // Manual check based on bounding rect relative to scroll container
    const checkVisibility = () => {
      if (!el) return;
      const parentRect = scrollParent
        ? scrollParent.getBoundingClientRect()
        : {
            top: 0,
            bottom: window.innerHeight || document.documentElement.clientHeight,
          };
      const elRect = el.getBoundingClientRect();

      // Buffer of 80px
      if (elRect.top <= parentRect.bottom + 80 && elRect.bottom >= parentRect.top - 50) {
        setIsInView(true);
      }
    };

    // Check once after DOM layout
    const initialTimer = setTimeout(checkVisibility, 50);

    // Listen to scroll on the actual scrollable container (or window)
    const scrollTarget: EventTarget = scrollParent || window;
    const handleScroll = () => {
      checkVisibility();
    };

    scrollTarget.addEventListener("scroll", handleScroll, { passive: true });

    // Also attach IntersectionObserver
    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      try {
        observer = new IntersectionObserver(
          ([entry]) => {
            if (entry.isIntersecting) {
              setIsInView(true);
              if (triggerOnce) {
                observer?.unobserve(el);
              }
            } else if (!triggerOnce) {
              setIsInView(false);
            }
          },
          {
            root: scrollParent,
            rootMargin,
            threshold,
          }
        );
        observer.observe(el);
      } catch (e) {
        console.warn("IntersectionObserver initialization fallback to scroll listener", e);
      }
    }

    return () => {
      clearTimeout(initialTimer);
      scrollTarget.removeEventListener("scroll", handleScroll);
      if (observer) {
        observer.disconnect();
      }
    };
  }, [isInView, rootMargin, threshold, triggerOnce]);

  return [ref, isInView] as const;
}

export default useInView;
