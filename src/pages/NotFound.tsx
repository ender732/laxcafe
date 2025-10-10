import { useLocation } from "react-router-dom";
import { useState } from "react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

const NotFound = () => {
  const [language, setLanguage] = useState('es-DO'); // Dominican Spanish default
  const { t, i18n } = useTranslation();
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100">
      <div className="absolute top-4 right-4">
        <select
          value={language}
          onChange={e => {
            setLanguage(e.target.value);
            i18n.changeLanguage(e.target.value);
          }}
          className="border rounded px-2 py-1 text-sm"
          aria-label="Select language"
        >
          <option value="es-DO">Español Dominicano (default)</option>
          <option value="en">English</option>
          <option value="zh">Mandarin 中文</option>
          <option value="ht">Kreyòl Ayisyen</option>
        </select>
      </div>
      <div className="text-center">
        <h1 className="mb-4 text-4xl font-bold">404</h1>
  <p className="mb-4 text-xl text-gray-600">{t('not_found')}</p>
        <a href="/" className="text-blue-500 underline hover:text-blue-700">
          {t('return_home')}
        </a>
      </div>
    </div>
  );
};

export default NotFound;
