import { forwardRef } from 'react';
import { RefreshCw } from 'lucide-react';
import { Link, type LinkProps } from 'react-router-dom';
import { clsx } from 'clsx';
import { Button, type ButtonProps } from './Button';
import { getButtonClassName } from './buttonStyles';

interface ResponsiveButtonBaseProps {
  label: string;
  icon: React.ReactNode;
  mobileLabel?: string;
  showIconOnDesktop?: boolean;
  labelBreakpoint?: 'sm' | 'md' | 'lg';
}

export interface ResponsiveButtonProps
  extends Omit<ButtonProps, 'children' | 'leftIcon' | 'rightIcon'>, ResponsiveButtonBaseProps {}

export interface ResponsiveButtonLinkProps
  extends Omit<LinkProps, 'children'>, ResponsiveButtonBaseProps {
  className?: string;
  variant?: NonNullable<ButtonProps['variant']>;
  size?: NonNullable<ButtonProps['size']>;
}

export interface RefreshButtonProps extends Omit<ResponsiveButtonProps, 'icon'> {
  spinning?: boolean;
  iconClassName?: string;
}

function ResponsiveButtonContent({
  label,
  icon,
  mobileLabel,
  showIconOnDesktop = true,
  labelBreakpoint = 'sm',
}: ResponsiveButtonBaseProps) {
  const labelVisibilityClass =
    labelBreakpoint === 'md'
      ? 'hidden md:inline'
      : labelBreakpoint === 'lg'
        ? 'hidden lg:inline'
        : 'hidden sm:inline';

  const mobileVisibilityClass =
    labelBreakpoint === 'md' ? 'md:hidden' : labelBreakpoint === 'lg' ? 'lg:hidden' : 'sm:hidden';

  return (
    <>
      <span className={clsx('flex-shrink-0', !showIconOnDesktop && mobileVisibilityClass)}>
        {icon}
      </span>
      <span className={clsx('whitespace-nowrap', labelVisibilityClass)}>{label}</span>
      {mobileLabel && (
        <span className={clsx('whitespace-nowrap', mobileVisibilityClass)}>{mobileLabel}</span>
      )}
    </>
  );
}

export const ResponsiveButton = forwardRef<HTMLButtonElement, ResponsiveButtonProps>(
  (
    {
      label,
      icon,
      mobileLabel,
      showIconOnDesktop = true,
      labelBreakpoint = 'sm',
      className,
      title,
      'aria-label': ariaLabel,
      size = 'md',
      ...props
    },
    ref
  ) => {
    const accessibleLabel = ariaLabel ?? title ?? label;

    const responsivePaddingClass =
      labelBreakpoint === 'md'
        ? clsx(
            'min-h-11 min-w-11 px-0 md:min-w-0 md:px-3',
            size === 'md' && 'md:px-4',
            size === 'lg' && 'md:px-6'
          )
        : labelBreakpoint === 'lg'
          ? clsx(
              'min-h-11 min-w-11 px-0 lg:min-w-0 lg:px-3',
              size === 'md' && 'lg:px-4',
              size === 'lg' && 'lg:px-6'
            )
          : clsx(
              'min-h-11 min-w-11 px-0 sm:min-w-0 sm:px-3',
              size === 'md' && 'sm:px-4',
              size === 'lg' && 'sm:px-6'
            );

    return (
      <Button
        ref={ref}
        size={size}
        title={accessibleLabel}
        aria-label={accessibleLabel}
        className={clsx(responsivePaddingClass, className)}
        {...props}
      >
        <ResponsiveButtonContent
          label={label}
          icon={icon}
          mobileLabel={mobileLabel}
          showIconOnDesktop={showIconOnDesktop}
          labelBreakpoint={labelBreakpoint}
        />
      </Button>
    );
  }
);

ResponsiveButton.displayName = 'ResponsiveButton';

export function ResponsiveButtonLink({
  label,
  icon,
  mobileLabel,
  showIconOnDesktop = true,
  labelBreakpoint = 'sm',
  className,
  title,
  'aria-label': ariaLabel,
  variant = 'primary',
  size = 'md',
  ...props
}: ResponsiveButtonLinkProps) {
  const accessibleLabel = ariaLabel ?? title ?? label;
  const responsivePaddingClass =
    labelBreakpoint === 'md'
      ? clsx(
          'min-h-11 min-w-11 px-0 md:min-w-0 md:px-3',
          size === 'md' && 'md:px-4',
          size === 'lg' && 'md:px-6'
        )
      : labelBreakpoint === 'lg'
        ? clsx(
            'min-h-11 min-w-11 px-0 lg:min-w-0 lg:px-3',
            size === 'md' && 'lg:px-4',
            size === 'lg' && 'lg:px-6'
          )
        : clsx(
            'min-h-11 min-w-11 px-0 sm:min-w-0 sm:px-3',
            size === 'md' && 'sm:px-4',
            size === 'lg' && 'sm:px-6'
          );

  return (
    <Link
      title={accessibleLabel}
      aria-label={accessibleLabel}
      className={getButtonClassName(variant, size, clsx(responsivePaddingClass, className))}
      {...props}
    >
      <ResponsiveButtonContent
        label={label}
        icon={icon}
        mobileLabel={mobileLabel}
        showIconOnDesktop={showIconOnDesktop}
        labelBreakpoint={labelBreakpoint}
      />
    </Link>
  );
}

export function RefreshButton({
  label,
  spinning = false,
  iconClassName = 'h-4 w-4',
  variant = 'outline',
  labelBreakpoint = 'md',
  className,
  ...props
}: RefreshButtonProps) {
  return (
    <ResponsiveButton
      variant={variant}
      label={label}
      labelBreakpoint={labelBreakpoint}
      icon={<RefreshCw className={clsx(iconClassName, spinning && 'animate-spin')} />}
      className={clsx('bg-white shadow-sm', className)}
      {...props}
    />
  );
}
