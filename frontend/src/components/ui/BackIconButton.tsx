import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { clsx } from 'clsx';

const baseClasses =
  'inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 shadow-sm transition-all duration-200 hover:border-gray-300 hover:bg-gray-50 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary-500/20 disabled:cursor-not-allowed disabled:opacity-50';

export interface BackIconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  iconClassName?: string;
}

export interface BackIconLinkProps extends LinkProps {
  className?: string;
  iconClassName?: string;
}

export const BackIconButton = forwardRef<HTMLButtonElement, BackIconButtonProps>(
  (
    { className, iconClassName, title, 'aria-label': ariaLabel, type = 'button', ...props },
    ref
  ) => {
    const { t } = useTranslation();
    const label = title ?? ariaLabel ?? t('common.back');

    return (
      <button
        ref={ref}
        type={type}
        title={label}
        aria-label={label}
        className={clsx(baseClasses, className)}
        {...props}
      >
        <ArrowLeft className={clsx('h-4.5 w-4.5', iconClassName)} />
      </button>
    );
  }
);

BackIconButton.displayName = 'BackIconButton';

export function BackIconLink({
  className,
  iconClassName,
  title,
  'aria-label': ariaLabel,
  ...props
}: BackIconLinkProps) {
  const { t } = useTranslation();
  const label = title ?? ariaLabel ?? t('common.back');

  return (
    <Link title={label} aria-label={label} className={clsx(baseClasses, className)} {...props}>
      <ArrowLeft className={clsx('h-4.5 w-4.5', iconClassName)} />
    </Link>
  );
}
