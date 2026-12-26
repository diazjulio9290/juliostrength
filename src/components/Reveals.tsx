"use client";

import { useEffect } from "react";
import { animate } from "motion/mini";

export default function Reveals() {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const observer = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        if (!reduce.matches) {
          animate(target, { opacity: [0.25, 1], transform: ["translateY(12px)", "none"] },
            { duration: 0.4, ease: "easeOut" });
        }
      }
    });
    document.querySelectorAll(".content-section .display-title").forEach((title) => observer.observe(title));
    return () => observer.disconnect();
  }, []);
  return null;
}
