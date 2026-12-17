import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';

export type AudienceScope = 'private' | 'shared' | 'host';

export interface AudienceHintProps {
  audience: AudienceScope;
  text: string;
  id?: string;
  className?: string;
}

const AUDIENCE_LABEL: Record<AudienceScope, string> = {
  private: 'Private',
  shared: 'Shared',
  host: 'Host only',
};

/**
 * Explains who can read a field before the participant types (§7).
 */
export function AudienceHint({ audience, text, id, className = '' }: AudienceHintProps) {
  return (
    <p
      id={id}
      className={[
        'inline-flex items-center gap-1.5 rounded-[8px] bg-mist px-2.5 py-1 text-sm leading-5 text-pine',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" className="shrink-0">
        {audience === 'private' ? (
          <>
            <rect x="3.5" y="7" width="9" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
            <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" strokeWidth="1.4" />
          </>
        ) : audience === 'host' ? (
          <path
            d="M8 2.2 13 4.3v3.5c0 3-2.1 5.5-5 6.2-2.9-.7-5-3.2-5-6.2V4.3L8 2.2Z"
            stroke="currentColor"
            strokeWidth="1.4"
          />
        ) : (
          <>
            <circle cx="5.8" cy="6" r="2" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="10.5" cy="6.5" r="1.7" stroke="currentColor" strokeWidth="1.4" />
            <path d="M2.5 13c.4-2 1.8-3 3.3-3s2.9 1 3.3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M9.5 10.3c1.5.2 2.7 1.1 3 2.7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </>
        )}
      </svg>
      <span>
        <strong className="font-semibold">{AUDIENCE_LABEL[audience]}</strong> · {text}
      </span>
    </p>
  );
}

interface SharedFieldMeta {
  id?: string;
  name: string;
  label: string;
  hint?: string;
  audience?: AudienceHintProps;
  error?: string;
}

function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-sm leading-5 font-medium text-wax">
      <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" className="mt-0.5 shrink-0">
        <circle cx="8" cy="8" r="6.2" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 5v3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="8" cy="11.2" r="0.8" fill="currentColor" />
      </svg>
      <span>{error}</span>
    </p>
  );
}

function buildDescribedBy(
  hintId: string,
  audienceId: string,
  errorId: string,
  hasHint: boolean,
  hasAudience: boolean,
  hasError: boolean,
): string | undefined {
  const ids = [hasAudience && audienceId, hasHint && hintId, hasError && errorId].filter(Boolean);
  return ids.length > 0 ? ids.join(' ') : undefined;
}

interface FieldShellProps extends SharedFieldMeta {
  fieldId: string;
  hintId: string;
  audienceId: string;
  errorId: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

function FieldShell({
  fieldId,
  label,
  hint,
  audience,
  error,
  hintId,
  audienceId,
  errorId,
  required,
  className = '',
  children,
}: FieldShellProps) {
  return (
    <div className={['flex flex-col gap-1.5', className].filter(Boolean).join(' ')}>
      <label htmlFor={fieldId} className="text-base leading-6 font-medium text-pine">
        {label}
        {required ? <span aria-hidden="true" className="ml-1 text-wax">*</span> : null}
      </label>

      {audience ? (
        <div>
          <AudienceHint {...audience} id={audienceId} />
        </div>
      ) : null}

      {children}

      {hint ? (
        <p id={hintId} className="text-sm leading-5 text-pine/85">
          {hint}
        </p>
      ) : null}

      <FieldError id={errorId} error={error} />
    </div>
  );
}

export interface TextFieldProps
  extends SharedFieldMeta,
    Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'name'> {}

/**
 * Accessible single-line input (>= 48 px height, paste-friendly, inline error).
 */
export function TextField({
  id,
  name,
  label,
  hint,
  audience,
  error,
  autoComplete = 'off',
  required,
  className = '',
  ...rest
}: TextFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = `${fieldId}-hint`;
  const audienceId = `${fieldId}-audience`;
  const errorId = `${fieldId}-error`;
  const describedBy = buildDescribedBy(
    hintId,
    audienceId,
    errorId,
    Boolean(hint),
    Boolean(audience),
    Boolean(error),
  );

  return (
    <FieldShell
      fieldId={fieldId}
      name={name}
      label={label}
      hint={hint}
      audience={audience}
      error={error}
      hintId={hintId}
      audienceId={audienceId}
      errorId={errorId}
      required={required}
    >
      <input
        {...rest}
        id={fieldId}
        name={name}
        autoComplete={autoComplete}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        className={[
          'min-h-12 w-full rounded-[12px] bg-paper px-3.5 py-2.5 text-base leading-6 text-pine placeholder:text-pine/55',
          'border-2 transition-[border-color,background-color] duration-150',
          error ? 'border-wax' : 'border-pine/35 focus:border-pine',
          'disabled:cursor-not-allowed disabled:bg-mist/50 disabled:opacity-70',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      />
    </FieldShell>
  );
}

export interface TextAreaProps
  extends SharedFieldMeta,
    Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id' | 'name'> {}

/**
 * Accessible multi-line wish or note input (64ch max measure, paste-friendly).
 */
export function TextArea({
  id,
  name,
  label,
  hint,
  audience,
  error,
  autoComplete = 'off',
  required,
  rows = 4,
  className = '',
  ...rest
}: TextAreaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = `${fieldId}-hint`;
  const audienceId = `${fieldId}-audience`;
  const errorId = `${fieldId}-error`;
  const describedBy = buildDescribedBy(
    hintId,
    audienceId,
    errorId,
    Boolean(hint),
    Boolean(audience),
    Boolean(error),
  );

  return (
    <FieldShell
      fieldId={fieldId}
      name={name}
      label={label}
      hint={hint}
      audience={audience}
      error={error}
      hintId={hintId}
      audienceId={audienceId}
      errorId={errorId}
      required={required}
      className="max-w-[64ch]"
    >
      <textarea
        {...rest}
        id={fieldId}
        name={name}
        rows={rows}
        autoComplete={autoComplete}
        required={required}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={describedBy}
        className={[
          'min-h-24 w-full rounded-[12px] bg-paper px-3.5 py-2.5 text-base leading-6 text-pine placeholder:text-pine/55',
          'border-2 transition-[border-color,background-color] duration-150',
          error ? 'border-wax' : 'border-pine/35 focus:border-pine',
          'disabled:cursor-not-allowed disabled:bg-mist/50 disabled:opacity-70',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      />
    </FieldShell>
  );
}

export interface CheckboxFieldProps
  extends SharedFieldMeta,
    Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'name' | 'type'> {}

/**
 * Accessible checkbox where label and input share one 48 px minimum hit target.
 */
export function CheckboxField({
  id,
  name,
  label,
  hint,
  audience,
  error,
  required,
  className = '',
  ...rest
}: CheckboxFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const hintId = `${fieldId}-hint`;
  const audienceId = `${fieldId}-audience`;
  const errorId = `${fieldId}-error`;
  const describedBy = buildDescribedBy(
    hintId,
    audienceId,
    errorId,
    Boolean(hint),
    Boolean(audience),
    Boolean(error),
  );

  return (
    <div className="flex flex-col gap-1.5">
      {audience ? (
        <div>
          <AudienceHint {...audience} id={audienceId} />
        </div>
      ) : null}

      <label
        htmlFor={fieldId}
        className={[
          'flex min-h-12 cursor-pointer items-start gap-3 rounded-[12px] border-2 px-3.5 py-3 touch-manipulation',
          error ? 'border-wax bg-paper' : 'border-pine/25 bg-paper hover:border-pine/60',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <input
          {...rest}
          id={fieldId}
          name={name}
          type="checkbox"
          required={required}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={describedBy}
          className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded accent-pine"
        />
        <span className="min-w-0 text-base leading-6 text-pine">
          <span className="font-medium">{label}</span>
          {required ? <span aria-hidden="true" className="ml-1 text-wax">*</span> : null}
          {hint ? (
            <span id={hintId} className="mt-0.5 block text-sm leading-5 text-pine/85">
              {hint}
            </span>
          ) : null}
        </span>
      </label>

      <FieldError id={errorId} error={error} />
    </div>
  );
}
