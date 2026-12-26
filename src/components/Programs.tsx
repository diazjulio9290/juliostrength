import { ArrowUpRight } from "lucide-react";
import plans, { formatPrice, type Plan } from "@/data/plans";
import styles from "./Programs.module.css";

type Props = {
  selected?: Plan;
  onSelect: (plan?: Plan) => void;
};

export default function Programs({ selected, onSelect }: Props) {
  return (
    <section id="programs" className="content-section" aria-labelledby="pricing-title">
      <div className="wrap">
        <p className="eyebrow">1:1 online coaching</p>
        <h2 className="display-title" id="pricing-title">Choose your <em>timeline.</em></h2>
        <p className={styles.description}>
          Every plan includes custom training and nutrition, video form reviews, weekly check-ins and direct messages with Julio.
        </p>
        <details className={styles.features}>
          <summary>What else is included?</summary>
          <p>You’ll also get a supplement plan, step and cardio targets, habit tracking and monthly goals.
            I reply to messages within 24 to 48 hours.</p>
        </details>
        <div className={styles.plans} role="group" aria-label="Select a plan to discuss on your call">
          {plans.map((plan) => {
            const active = selected?.months === plan.months;
            return (
              <button key={plan.months} type="button" aria-pressed={active}
                onClick={() => onSelect(active ? undefined : plan)}>
                <span className={styles.dot} aria-hidden />
                <strong>{plan.months} months</strong>
                <span className={styles.total}>{formatPrice(plan.price)} <small>total</small></span>
                <span className={styles.equivalent}>
                  Equivalent to {formatPrice(plan.price / plan.months)}/month
                </span>
              </button>
            );
          })}
        </div>
        <div className="actions">
          <a href="#contact" className="btn-primary">
            Book a free 15-min call <ArrowUpRight size={18} aria-hidden />
          </a>
          <p className={styles.detail} aria-live="polite">
            {selected ? `Discuss the ${selected.months}-month plan with Julio. The call is free.` :
              "You can also decide on a plan during your call."}
          </p>
        </div>
      </div>
    </section>
  );
}
