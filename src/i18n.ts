import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import esDO from './locales/es-DO.json';
import en from './locales/en.json';
import zh from './locales/zh.json';
import ht from './locales/ht.json';

i18n
  .use(initReactI18next)
  .init({
    resources: {
      'es-DO': { translation: esDO },
      en: { translation: en },
      zh: { translation: zh },
      ht: { translation: ht },
    },
    lng: 'es-DO',
    fallbackLng: 'es-DO',
    interpolation: { escapeValue: false },
  });

export default i18n;
