import { ArrowUpRight } from "lucide-react";
import coach from "@/data/coach";
import styles from "./About.module.css";

export default function About() {
  return (
    <section id="about" className="content-section" aria-labelledby="about-title">
      <div className={`wrap ${styles.bio}`}>
        <div>
          <p className="eyebrow">Meet your coach</p>
          <h2 id="about-title" className="display-title">
            Julio <em>Diaz Jr.</em>
          </h2>
          <a
            href={coach.instagram}
            target="_blank"
            rel="noopener noreferrer"
            className={`text-link ${styles.social}`}
            aria-label="JulioStrength on Instagram (opens in a new tab)"
          >
            @juliostrength <ArrowUpRight size={18} aria-hidden="true" />
          </a>
        </div>
        <div>
          <p className={styles.intro}>
            After serving in the U.S. Navy, I settled in Portland, Oregon, where I live with my family.
            I’m an amateur bodybuilder and online coach.
          </p>
          <p className={styles.story}>
            I help busy people build muscle, lose fat and learn how to lift. We start with the days you
            can get to the gym. From there, I’ll help you improve your form, work up to heavier lifts
            and find eating habits you can keep.
          </p>
          <dl className={styles.credentials}>
            <div>
              <dt>NASM</dt>
              <dd>Certified Personal Trainer and Certified Nutrition Coach</dd>
            </div>
            <div>
              <dt>J3U</dt>
              <dd>Level 1 University</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
