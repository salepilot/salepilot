import React, { useId } from 'react';

export interface FormFieldProps {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  error?: string | React.ReactNode;
  required?: boolean;
  /** Id del control hijo; si se omite se usa el id del hijo o uno generado. */
  htmlFor?: string;
  children: React.ReactElement<{
    id?: string | undefined;
    'aria-describedby'?: string | undefined;
    error?: boolean | undefined;
  }>;
  className?: string;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  hint,
  error,
  required = false,
  htmlFor,
  children,
  className = '',
}) => {
  const generatedId = useId();

  if (!React.isValidElement(children)) {
    return null;
  }

  const childProps = children.props as { id?: string };
  const childId = htmlFor || childProps.id || `field-${generatedId}`;
  const hintId = hint ? `${childId}-hint` : undefined;
  const errorId = error ? `${childId}-error` : undefined;

  const describedBy = [hintId, errorId].filter(Boolean).join(' ');

  // Intrinsic HTML elements ('div', 'input', 'select', etc.) must NEVER receive custom non-standard attributes like `error`
  const isHtmlTag = typeof children.type === 'string';

  const propsToPass: Partial<{
    id: string;
    error: boolean;
    'aria-invalid': boolean;
    'aria-describedby': string;
  }> = {
    id: childId,
  };

  if (error) {
    propsToPass['aria-invalid'] = true;
    if (!isHtmlTag) {
      propsToPass.error = true;
    }
  }

  if (describedBy) {
    propsToPass['aria-describedby'] = describedBy;
  }

  const clonedChild = React.cloneElement(children, propsToPass);

  return (
    <div className={`flex flex-col gap-1.5 w-full ${className}`}>
      {label && (
        <label
          htmlFor={childId}
          className="text-sm font-medium text-[var(--color-text)] flex items-center justify-between"
        >
          <span>
            {label}
            {required && <span className="text-[var(--color-danger)] ml-1" aria-hidden="true">*</span>}
          </span>
        </label>
      )}

      {clonedChild}

      {hint && !error && (
        <p id={hintId} className="text-xs text-[var(--color-text-muted)] mt-0.5">
          {hint}
        </p>
      )}

      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-[var(--color-danger)] mt-0.5">
          {error}
        </p>
      )}
    </div>
  );
};
