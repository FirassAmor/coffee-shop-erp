import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Check } from 'lucide-react';

interface Language {
  code: string;
  label: string;
  fullName: string;
  flag: string;
}

const LANGUAGES: Language[] = [
  { code: 'en', label: 'EN', fullName: 'English', flag: '🇬🇧' },
  { code: 'fr', label: 'FR', fullName: 'Français', flag: '🇫🇷' },
];

interface LanguageSwitcherProps {
  /** 'light' for dark backgrounds (admin), 'dark' for light backgrounds (default) */
  theme?: 'light' | 'dark';
  /** Show only the flag icon, no label/chevron */
  iconOnly?: boolean;
}

export function LanguageSwitcher({ theme = 'dark', iconOnly = false }: LanguageSwitcherProps) {
  const { i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const currentLang = i18n.language.slice(0, 2);
  const defaultLang: Language = { code: 'en', label: 'EN', fullName: 'English', flag: '🇬🇧' };
  const current = LANGUAGES.find((l) => l.code === currentLang) ?? defaultLang;

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => {
      document.removeEventListener('mousedown', handler);
    };
  }, []);

  const handleSelect = (code: string) => {
    void i18n.changeLanguage(code);
    setOpen(false);
  };

  const isLight = theme === 'light';

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
        }}
        className={`flex items-center justify-center transition-all ${
          iconOnly
            ? `gap-1 px-2 py-1 rounded-full text-xs font-bold border ${
                isLight
                  ? 'text-white border-white/40 bg-white/15 hover:bg-white/25 active:bg-white/30'
                  : 'text-gray-700 border-gray-300 bg-white hover:bg-gray-50'
              }`
            : `gap-1 px-1.5 py-1 rounded-lg text-xs font-semibold ${
                isLight
                  ? 'text-white/80 hover:bg-white/15 border border-white/20'
                  : 'text-gray-600 hover:bg-gray-100 border border-gray-200 bg-white'
              }`
        }`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={current.label}
      >
        <span className="text-base leading-none">{current.flag}</span>
        <span>{current.label}</span>
        {!iconOnly && (
          <ChevronDown className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} />
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-1.5 w-44 bg-white rounded-xl shadow-lg border border-gray-100 py-1 z-50 overflow-hidden">
          {LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              role="option"
              aria-selected={lang.code === currentLang}
              onClick={() => {
                handleSelect(lang.code);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2 text-sm transition-colors ${
                lang.code === currentLang
                  ? 'bg-amber-50 text-amber-700 font-semibold'
                  : 'text-gray-700 hover:bg-gray-50'
              }`}
            >
              <span className="text-base">{lang.flag}</span>
              <span className="flex-1 text-left">{lang.fullName}</span>
              <span className="text-xs font-medium text-gray-400 tabular-nums">{lang.label}</span>
              {lang.code === currentLang && (
                <Check className="h-3.5 w-3.5 text-amber-600 flex-shrink-0" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
