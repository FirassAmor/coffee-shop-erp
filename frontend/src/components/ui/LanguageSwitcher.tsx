import { useTranslation } from 'react-i18next';
import { Languages } from 'lucide-react';

const LANGUAGES = [
  { code: 'en', label: 'EN', flag: '🇬🇧' },
  { code: 'fr', label: 'FR', flag: '🇫🇷' },
] as const;

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const currentLang = i18n.language.slice(0, 2);

  const toggleLanguage = () => {
    const next = currentLang === 'en' ? 'fr' : 'en';
    void i18n.changeLanguage(next);
  };

  const current = LANGUAGES.find((l) => l.code === currentLang) ?? LANGUAGES[0];
  const next = LANGUAGES.find((l) => l.code !== currentLang) ?? LANGUAGES[1];

  return (
    <button
      onClick={toggleLanguage}
      title={`Switch to ${next.label}`}
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors border border-gray-200"
      aria-label={`Current language: ${current.label}. Click to switch to ${next.label}`}
    >
      <Languages className="h-4 w-4" />
      <span>{current.flag}</span>
      <span className="hidden sm:inline">{current.label}</span>
    </button>
  );
}
