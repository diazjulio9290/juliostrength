import Image from "next/image";
import { ArrowRight, ArrowUpRight, CalendarCheck, Dumbbell, SquarePlay, Utensils } from "lucide-react";
import coach from "@/data/coach";
import { coaching } from "@/data/coaching";
import styles from "./Hero.module.css";

const icons = {
  training: Dumbbell,
  nutrition: Utensils,
  video: SquarePlay,
  "check-ins": CalendarCheck,
};

export default function Hero() {
  return (
    <section aria-labelledby="headline" className={styles.hero}>
      <div className={styles.field}>
        <div className={styles.photo}>
          <Image
            src="/images/coach/hero.jpg"
            alt="Coach Julio Diaz Jr. in the gym"
            fill
            sizes="(max-width: 640px) 106vw, (max-width: 1450px) 65vw, 930px"
            preload
          />
        </div>
        <div className={`wrap ${styles.inner}`}>
          <div className={styles.caption}>
            <strong>{coach.name}</strong>
            <span>NASM CPT + CNC</span>
          </div>
          <div className={styles.pitch}>
            <p className="eyebrow">1:1 online coaching</p>
            <h1 id="headline" className={`display-title ${styles.headline}`}>
              <span>Lift with</span> <em>intent.</em>
            </h1>
            <p className={styles.deck}>
              Build muscle and lose fat on a busy schedule. I’ll review your lifts and adjust your plan each week.
            </p>
            <div className="actions">
              <a href="#contact" className="btn-primary">
                Book a free 15-min call <ArrowUpRight size={18} aria-hidden />
              </a>
              <a href="#programs" className="text-link">See pricing <ArrowRight size={18} aria-hidden /></a>
            </div>
          </div>
        </div>
      </div>
      <div className={styles.strip}>
        <div className={styles.services}>
          {coaching.map(({ id, title }) => {
            const Icon = icons[id];
            return <a key={id} href={`#${id}`}><Icon aria-hidden />{title}</a>;
          })}
        </div>
      </div>
    </section>
  );
}
