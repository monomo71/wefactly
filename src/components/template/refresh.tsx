"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Kijkt nog een paar keer of de betaling binnen is. */
export function Refresh() {
  const router = useRouter();
  useEffect(() => {
    let left = 20;
    const timer = setInterval(() => {
      if (left-- > 0) router.refresh();
      else clearInterval(timer);
    }, 3000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
