import { useId } from "react";

import { cn } from "@/lib/utils";

/** De vier papierbanen uit het logo, groot als beeld. Alleen versiering, dus onzichtbaar voor een schermlezer. */
export function Bands({ className }: { className?: string }) {
  const id = useId();
  const bands = [
    { key: "a", d: "M0 0L120 0L200 340L80 340Z", from: "#FFB52E", to: "#FF2F74", order: 0, direction: "down" },
    { key: "b", d: "M180 0L300 0L200 340L80 340Z", from: "#C2188F", to: "#6A12B8", order: 1, direction: "up" },
    { key: "d", d: "M360 0L480 0L400 340L280 340Z", from: "#2BD0FF", to: "#2F8BFF", order: 3, direction: "up" },
    { key: "c", d: "M180 0L300 0L400 340L280 340Z", from: "#FF4FA3", to: "#7A2BFF", order: 2, direction: "down" },
  ];
  return (
    <svg viewBox="0 0 480 340" aria-hidden className={cn("block overflow-visible", className)}>
      <defs>
        {bands.map((band) => (
          <linearGradient key={band.key} id={`${id}${band.key}`} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor={band.from} />
            <stop offset="1" stopColor={band.to} />
          </linearGradient>
        ))}
      </defs>
      {bands.map((band) => (
        <path key={band.key} d={band.d} fill={`url(#${id}${band.key})`} className={cn("site-band", band.direction === "up" ? "site-band-up" : "site-band-down")} style={{ "--i": band.order } as React.CSSProperties} />
      ))}
    </svg>
  );
}
