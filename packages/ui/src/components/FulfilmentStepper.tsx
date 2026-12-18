import { useId } from 'react';
import { Heading, Secondary } from './Typography';
import type { FulfilmentStage } from '../contracts/purchaseExit';
import type { GiftMode } from '../contracts/rooms';

export interface FulfilmentStepperProps {
  stage: FulfilmentStage;
  giftMode: GiftMode;
  heading?: string;
  headingAs?: 'h2' | 'h3' | 'h4';
  className?: string;
}

interface StepDefinition {
  readonly key: Exclude<FulfilmentStage, 'unreserved'>;
  readonly label: string;
  readonly detail: string;
}

const STANDARD_STEPS: readonly StepDefinition[] = [
  { key: 'reserved', label: 'Reserved', detail: 'Gift chosen and held' },
  { key: 'bought', label: 'Bought', detail: 'Purchase locked against repair' },
  { key: 'sent', label: 'Sent', detail: 'Handed off or posted' },
  { key: 'received', label: 'Received', detail: 'Delivery confirmed' },
];

const HANDMADE_STEPS: readonly StepDefinition[] = [
  { key: 'reserved', label: 'Reserved', detail: 'Craft started and held' },
  { key: 'sent', label: 'Sent', detail: 'Handmade gift posted' },
  { key: 'received', label: 'Received', detail: 'Delivery confirmed' },
];

const STAGE_ORDER: Record<FulfilmentStage, number> = {
  unreserved: 0,
  reserved: 1,
  bought: 2,
  sent: 3,
  received: 4,
};

function StepIcon({ state }: { state: 'done' | 'current' | 'upcoming' }) {
  if (state === 'done') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="none">
        <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.8" />
        <path
          d="m6.8 10.2 2.1 2.1 4.3-4.4"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (state === 'current') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="none">
        <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="10" cy="10" r="3" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="none">
      <circle
        cx="10"
        cy="10"
        r="7.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeDasharray="3 2.5"
      />
    </svg>
  );
}

/**
 * Accessible milestone stepper for gift fulfilment (§7, Screen 10).
 * Adapts to handmade exchanges (`reserved -> sent -> received`) and communicates
 * progress via icons, border styles, and explicit state labels (never color alone).
 */
export function FulfilmentStepper({
  stage,
  giftMode,
  heading = 'Fulfilment milestones',
  headingAs = 'h2',
  className = '',
}: FulfilmentStepperProps) {
  const headingId = useId();
  const steps = giftMode === 'handmade' ? HANDMADE_STEPS : STANDARD_STEPS;
  const currentRank = STAGE_ORDER[stage];

  return (
    <section
      aria-labelledby={headingId}
      className={['sledge-fold flex flex-col gap-4 p-5', className].filter(Boolean).join(' ')}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Heading as={headingAs} id={headingId}>
          {heading}
        </Heading>
        <Secondary className="text-pine/85">
          {giftMode === 'handmade'
            ? 'Handmade path (skips Bought)'
            : 'Standard gift path'}
        </Secondary>
      </div>

      <ol className="sledge-perforated grid grid-cols-1 gap-3 pt-4 sm:grid-cols-2">
        {steps.map((step, index) => {
          const stepRank = STAGE_ORDER[step.key];
          const state: 'done' | 'current' | 'upcoming' =
            currentRank > stepRank || (stage === 'received' && step.key === 'received')
              ? 'done'
              : currentRank === stepRank
                ? 'current'
                : 'upcoming';

          const cardClasses =
            state === 'current'
              ? 'border-2 border-solid border-pine bg-pine text-paper'
              : state === 'done'
                ? 'border-2 border-solid border-pine/45 bg-mist text-pine'
                : 'border-2 border-dashed border-pine/30 bg-paper text-pine';

          const stateLabel =
            state === 'done' ? 'Done' : state === 'current' ? 'Current' : 'Upcoming';

          return (
            <li
              key={step.key}
              aria-current={state === 'current' ? 'step' : undefined}
              data-surface={state === 'current' ? 'pine' : undefined}
              className={`flex items-start gap-3 rounded-[12px] p-3.5 ${cardClasses}`}
            >
              <span className="mt-0.5 shrink-0">
                <StepIcon state={state} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold">
                    {index + 1}. {step.label}
                  </span>
                  <span className="text-xs leading-4 font-semibold">
                    {stateLabel}
                  </span>
                </div>
                <p
                  className={
                    state === 'current'
                      ? 'mt-1 text-sm leading-5 text-paper/90'
                      : 'mt-1 text-sm leading-5 text-pine/85'
                  }
                >
                  {step.detail}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
