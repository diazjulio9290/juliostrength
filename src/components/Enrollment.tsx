"use client";

import { useState, type ReactNode } from "react";
import type { Plan } from "@/data/plans";
import type { BookingMode } from "@/lib/consultation";
import Contact from "./Contact";
import Programs from "./Programs";

export default function Enrollment({ children, mode }: { children: ReactNode; mode: BookingMode }) {
  const [plan, setPlan] = useState<Plan>();
  return (
    <>
      <Programs selected={plan} onSelect={setPlan} />
      {children}
      <Contact plan={plan} mode={mode} />
    </>
  );
}
