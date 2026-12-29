import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import HttpBackend from 'i18next-http-backend';
import LanguageDetector from 'i18next-browser-languagedetector';

i18n
  .use(HttpBackend)
  // Detecteer de gebruikerstaal automatisch in de browser
  .use(LanguageDetector)
  // Pas het door naar react-i18next
  .use(initReactI18next)
  .init({
    fallbackLng: 'nl',
    supportedLngs: ['nl', 'en'],
    
    // Bij development kan debug op true
    debug: false,
    
    interpolation: {
      escapeValue: false, // Niet nodig voor React, die escapes al XSS
    },
    
    // Voorkomt laden van missende vertalingen (als die er niet is, val terug op NL)
    backend: {
      loadPath: '/locales/{{lng}}/{{ns}}.json',
    }
  });

export default i18n;