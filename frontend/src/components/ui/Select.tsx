import { useState, useRef, useEffect, forwardRef } from 'react';
import React from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Check, X, Filter } from 'lucide-react';
import { twMerge } from 'tailwind-merge';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string;
}

interface ParsedOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface NodeWithChildrenProps {
  children?: React.ReactNode;
}

interface DropdownPosition {
  top: number;
  left: number;
  width: number;
}

function getNodeText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return '';
  }

  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }

  if (Array.isArray(node)) {
    return node.map(getNodeText).join('');
  }

  if (React.isValidElement(node)) {
    return getNodeText((node as React.ReactElement<NodeWithChildrenProps>).props.children);
  }

  return '';
}

function parseOptions(children: React.ReactNode): ParsedOption[] {
  const options: ParsedOption[] = [];

  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) {
      return;
    }

    const element = child as React.ReactElement<NodeWithChildrenProps>;

    if (element.type === React.Fragment || element.type === 'optgroup') {
      options.push(...parseOptions(element.props.children));
      return;
    }

    if (element.type === 'option') {
      const p = element.props as React.OptionHTMLAttributes<HTMLOptionElement>;
      options.push({
        value: String(p.value ?? ''),
        label: getNodeText(p.children),
        disabled: p.disabled,
      });
    }
  });

  return options;
}

function setRefValue<T>(ref: React.ForwardedRef<T>, value: T | null) {
  if (typeof ref === 'function') {
    ref(value);
    return;
  }

  if (ref) {
    ref.current = value;
  }
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      className,
      wrapperClassName,
      children,
      value,
      defaultValue,
      onChange,
      onBlur,
      disabled,
      id,
      name,
      ...props
    },
    ref
  ) => {
    const isControlled = value !== undefined;
    const [isOpen, setIsOpen] = useState(false);
    const [dropdownPosition, setDropdownPosition] = useState<DropdownPosition | null>(null);
    const wrapperRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const dropdownRef = useRef<HTMLUListElement | null>(null);
    const nativeSelectRef = useRef<HTMLSelectElement | null>(null);
    const options = parseOptions(children);
    const firstEnabledOptionValue = options.find((option) => !option.disabled)?.value ?? '';
    const [internalValue, setInternalValue] = useState(() => {
      if (defaultValue !== undefined) {
        return String(defaultValue);
      }

      return firstEnabledOptionValue;
    });

    useEffect(() => {
      if (!isControlled && !options.some((option) => option.value === internalValue)) {
        setInternalValue(firstEnabledOptionValue);
      }
    }, [firstEnabledOptionValue, internalValue, isControlled, options]);

    const currentValue = isControlled ? String(value) : internalValue;
    const selectedOption = options.find((o) => o.value === currentValue);
    const canClear =
      !disabled && currentValue !== '' && options.some((option) => option.value === '');

    useEffect(() => {
      const handler = (e: MouseEvent) => {
        const target = e.target as Node;
        const clickedTrigger = wrapperRef.current?.contains(target) ?? false;
        const clickedDropdown = dropdownRef.current?.contains(target) ?? false;

        if (!clickedTrigger && !clickedDropdown) {
          setIsOpen(false);
        }
      };
      document.addEventListener('mousedown', handler);
      return () => {
        document.removeEventListener('mousedown', handler);
      };
    }, []);

    useEffect(() => {
      if (!isOpen) {
        return;
      }

      const updatePosition = () => {
        if (!triggerRef.current) {
          return;
        }

        const rect = triggerRef.current.getBoundingClientRect();
        setDropdownPosition({
          top: rect.bottom + 4,
          left: rect.left,
          width: rect.width,
        });
      };

      updatePosition();

      window.addEventListener('resize', updatePosition);
      window.addEventListener('scroll', updatePosition, true);

      return () => {
        window.removeEventListener('resize', updatePosition);
        window.removeEventListener('scroll', updatePosition, true);
      };
    }, [isOpen]);

    useEffect(() => {
      if (!isControlled || !nativeSelectRef.current) {
        return;
      }

      nativeSelectRef.current.value = currentValue;
    }, [currentValue, isControlled]);

    const setSelectRef = (node: HTMLSelectElement | null) => {
      nativeSelectRef.current = node;
      setRefValue(ref, node);
    };

    const handleSelect = (optionValue: string) => {
      if (!isControlled) {
        setInternalValue(optionValue);
      }

      if (nativeSelectRef.current) {
        nativeSelectRef.current.value = optionValue;
        nativeSelectRef.current.dispatchEvent(new Event('input', { bubbles: true }));
        nativeSelectRef.current.dispatchEvent(new Event('change', { bubbles: true }));
      }

      setIsOpen(false);
    };

    const handleClear = (event: React.MouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.stopPropagation();
      handleSelect('');
    };

    return (
      <div ref={wrapperRef} className={twMerge('relative', wrapperClassName)}>
        {/* Trigger button */}
        <button
          ref={triggerRef}
          type="button"
          id={id}
          disabled={disabled}
          onClick={() => {
            setIsOpen((o) => !o);
          }}
          className={twMerge(
            'w-full rounded-lg border border-gray-300 bg-white',
            'pl-3 py-2 text-sm text-left text-gray-700 shadow-sm cursor-pointer transition-colors',
            canClear ? 'pr-14' : 'pr-8',
            'focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20',
            'disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-gray-50',
            isOpen && 'border-primary-500 ring-2 ring-primary-500/20',
            className
          )}
        >
          <span className={selectedOption ? '' : 'text-gray-400'}>
            {selectedOption?.label ?? '\u00A0'}
          </span>
        </button>
        {canClear && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear selection"
            className="absolute right-8 top-1/2 -translate-y-1/2 rounded p-0.5 text-gray-400 transition-colors hover:text-gray-600 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        <ChevronDown
          className={twMerge(
            'pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 transition-transform duration-150',
            isOpen && 'rotate-180'
          )}
        />

        {/* Dropdown panel */}
        {isOpen &&
          dropdownPosition &&
          createPortal(
            <ul
              ref={dropdownRef}
              role="listbox"
              className="fixed z-[140] overflow-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg max-h-60"
              style={{
                top: dropdownPosition.top,
                left: dropdownPosition.left,
                width: dropdownPosition.width,
              }}
            >
              {options.map((option) => {
                const isSelected = option.value === currentValue;
                return (
                  <li key={option.value} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      disabled={option.disabled}
                      onClick={() => {
                        handleSelect(option.value);
                      }}
                      className={twMerge(
                        'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors',
                        'hover:bg-primary-50 hover:text-primary-700',
                        'disabled:cursor-not-allowed disabled:opacity-40',
                        isSelected ? 'text-primary-700 font-medium' : 'text-gray-700'
                      )}
                    >
                      <span>{option.label}</span>
                      {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-primary-600" />}
                    </button>
                  </li>
                );
              })}
            </ul>,
            document.body
          )}

        {/* Hidden native select — keeps ref/name/value for form libraries (react-hook-form) */}
        <select
          ref={setSelectRef}
          value={isControlled ? currentValue : undefined}
          defaultValue={isControlled ? undefined : defaultValue}
          onChange={onChange}
          onBlur={onBlur}
          name={name}
          disabled={disabled}
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
          {...props}
        >
          {children}
        </select>
      </div>
    );
  }
);

Select.displayName = 'Select';

// ─── MultiSelectFilter ────────────────────────────────────────────────────────

export interface MultiSelectFilterOption {
  value: string;
  label: string;
}

export interface MultiSelectFilterProps {
  label: string;
  options: MultiSelectFilterOption[];
  selected: string[];
  onChange: (values: string[]) => void;
  className?: string;
}

export function MultiSelectFilter({
  label,
  options,
  selected,
  onChange,
  className,
}: MultiSelectFilterProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownPosition, setDropdownPosition] = useState<DropdownPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const selectedSet = new Set(selected);
  const hasSelection = selected.length > 0;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!triggerRef.current?.contains(target) && !dropdownRef.current?.contains(target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => {
      document.removeEventListener('mousedown', handler);
    };
  }, []);

  useEffect(() => {
    if (!isOpen || !triggerRef.current) {
      return;
    }
    const rect = triggerRef.current.getBoundingClientRect();
    const updatePos = () => {
      if (!triggerRef.current) {
        return;
      }
      const r = triggerRef.current.getBoundingClientRect();
      setDropdownPosition({ top: r.bottom + 4, left: r.left, width: Math.max(r.width, 192) });
    };
    updatePos();
    window.addEventListener('resize', updatePos);
    window.addEventListener('scroll', updatePos, true);
    return () => {
      window.removeEventListener('resize', updatePos);
      window.removeEventListener('scroll', updatePos, true);
    };
    void rect;
  }, [isOpen]);

  const toggle = (value: string) => {
    if (selectedSet.has(value)) {
      onChange(selected.filter((v) => v !== value));
    } else {
      onChange([...selected, value]);
    }
  };

  const clearAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange([]);
  };

  return (
    <div className={twMerge('relative', className)}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          setIsOpen((o) => !o);
        }}
        className={twMerge(
          'flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
          hasSelection
            ? 'border-primary-300 bg-primary-50 text-primary-700'
            : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50',
          isOpen && 'ring-2 ring-primary-500/20'
        )}
      >
        <Filter className="h-4 w-4 shrink-0" />
        <span>{label}</span>
        {hasSelection && (
          <span className="rounded-full bg-primary-600 px-1.5 py-px text-xs leading-none text-white">
            {selected.length}
          </span>
        )}
        <ChevronDown
          className={twMerge(
            'h-4 w-4 shrink-0 transition-transform duration-150',
            isOpen && 'rotate-180'
          )}
        />
      </button>

      {isOpen &&
        dropdownPosition &&
        createPortal(
          <div
            ref={dropdownRef}
            className="fixed z-[140] rounded-lg border border-gray-200 bg-white shadow-lg"
            style={{
              top: dropdownPosition.top,
              left: dropdownPosition.left,
              minWidth: dropdownPosition.width,
            }}
          >
            {/* Dropdown header */}
            <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2">
              <span className="text-xs font-medium text-gray-500">
                {selected.length > 0
                  ? t('common.selected', { count: selected.length })
                  : t('common.selectOptions')}
              </span>
              {hasSelection && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-gray-500 hover:bg-gray-100 hover:text-gray-700"
                >
                  <X className="h-3 w-3" />
                  {t('common.clear')}
                </button>
              )}
            </div>
            {/* Options */}
            <ul role="listbox" aria-multiselectable="true" className="max-h-60 overflow-auto py-1">
              {options.map((opt) => {
                const checked = selectedSet.has(opt.value);
                return (
                  <li key={opt.value} role="option" aria-selected={checked}>
                    <button
                      type="button"
                      onClick={() => {
                        toggle(opt.value);
                      }}
                      className={twMerge(
                        'flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors',
                        'hover:bg-primary-50 hover:text-primary-700',
                        checked ? 'font-medium text-primary-700' : 'text-gray-700'
                      )}
                    >
                      <span
                        className={twMerge(
                          'flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                          checked ? 'border-primary-600 bg-primary-600' : 'border-gray-300 bg-white'
                        )}
                      >
                        {checked && <Check className="h-3 w-3 text-white" />}
                      </span>
                      {opt.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>,
          document.body
        )}
    </div>
  );
}
