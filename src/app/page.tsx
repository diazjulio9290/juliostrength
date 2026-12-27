import { bookingMode } from "@/lib/booking-mode";
import Reveals from "@/components/Reveals";

import About from "@/components/About";
import Coaching from "@/components/Coaching";
import Enrollment from "@/components/Enrollment";
import FAQ from "@/components/FAQ";
import Hero from "@/components/Hero";
import Results from "@/components/Results";

export const metadata = { alternates: { canonical: "/" } };

export default function Page() {
  return (
    <main id="top">
      <Hero />
      <Reveals />
      <Coaching />
      <Results />
      <About />
      <Enrollment mode={bookingMode()}>
        <FAQ />
      </Enrollment>
    </main>
  );
}
