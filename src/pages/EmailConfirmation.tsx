import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Palmtree } from 'lucide-react';

export default function EmailConfirmation() {
  const { t, i18n } = useTranslation();
  const [language, setLanguage] = useState('es-DO'); // Dominican Spanish default
  const [countdown, setCountdown] = useState(5);
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          navigate('/');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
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
      <div className="absolute top-4 right-4">
        <select
          value={language}
          onChange={e => setLanguage(e.target.value)}
          className="border rounded px-2 py-1 text-sm"
          aria-label="Select language"
        >
          <option value="es-DO">Español Dominicano (default)</option>
          <option value="en">English</option>
          <option value="zh">Mandarin 中文</option>
          <option value="ht">Kreyòl Ayisyen</option>
        </select>
      </div>
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <div className="flex justify-center mb-4">
            <Palmtree className="h-12 w-12 text-green-600 drop-shadow-neon animate-spin-slow" />
          </div>
          <CheckCircle2 className="h-16 w-16 text-accent mx-auto mb-4" />
          <CardTitle className="text-2xl">{t('email_confirmed')}</CardTitle>
          <CardDescription>
            {/* Could add more translation keys for this message if needed */}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t('redirecting', { count: countdown })}
          </p>
          <Button onClick={() => navigate('/')} className="w-full">
            {t('go_dashboard')}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
