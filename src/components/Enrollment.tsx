"use client";

import { useState, type ReactNode } from "react";
import type { Plan } from "@/data/plans";
import Contact from "./Contact";
import Programs from "./Programs";

export default function Enrollment({ children }: { children: ReactNode }) {
  const [plan, setPlan] = useState<Plan>();
  return (
    <>
      <Programs selected={plan} onSelect={setPlan} />
      {children}
      <Contact plan={plan} />
    </>
  );
}
