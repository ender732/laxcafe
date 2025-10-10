import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Palmtree, LogOut } from 'lucide-react';

export default function Index() {
  const { t, i18n } = useTranslation();
  const [language, setLanguage] = useState('es-DO'); // Dominican Spanish default
  const { user, userRole, signOut, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user && userRole) {
      // Redirect based on role
      switch (userRole) {
        case 'admin':
          navigate('/admin-dashboard');
          break;
        case 'staff':
          navigate('/staff-dashboard');
          break;
        case 'viewer':
          navigate('/viewer-dashboard');
          break;
      }
    }
  }, [user, userRole, loading, navigate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    await signOut();
    navigate('/auth');
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto px-4 py-2 flex justify-end">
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
      </header>
      <header className="border-b">
        <div className="container mx-auto px-4 py-2 flex justify-end">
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
      </header>
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Palmtree className="h-8 w-8 text-primary" />
            <h1 className="text-2xl font-bold text-foreground">Café Manager</h1>
          </div>
          {user && (
            <Button onClick={handleLogout} variant="ghost" size="sm">
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          )}
        </div>
      </header>

      <main className="container mx-auto px-4 py-16">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <div className="space-y-4">
            <h1 className="text-5xl font-bold text-foreground">
              {t('login_title')}
            </h1>
            <p className="text-xl text-muted-foreground">
              {/* Could add more translation keys for this message if needed */}
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6 mt-12">
            <div
              className="p-6 rounded-lg border bg-card text-card-foreground cursor-pointer hover:shadow-lg transition"
              onClick={() => {
                if (user && userRole === 'admin') {
                  navigate('/admin-dashboard');
                } else {
                  navigate('/auth');
                }
              }}
              onKeyDown={e => {
                if ((e.key === 'Enter' || e.key === ' ') && user && userRole === 'admin') {
                  navigate('/admin-dashboard');
                } else if (e.key === 'Enter' || e.key === ' ') {
                  navigate('/auth');
                }
              }}
              role="button"
              tabIndex={0}
              aria-label="Go to Admin Dashboard or Auth"
            >
              <h3 className="text-lg font-semibold mb-2">{t('admin_dashboard')}</h3>
              <p className="text-sm text-muted-foreground">
                Full control over inventory, menu items, and system settings
              </p>
            </div>
            <div
              className="p-6 rounded-lg border bg-card text-card-foreground cursor-pointer hover:shadow-lg transition"
              onClick={() => {
                if (user && userRole === 'staff') {
                  navigate('/staff-dashboard');
                } else {
                  navigate('/auth');
                }
              }}
              onKeyDown={e => {
                if ((e.key === 'Enter' || e.key === ' ') && user && userRole === 'staff') {
                  navigate('/staff-dashboard');
                } else if (e.key === 'Enter' || e.key === ' ') {
                  navigate('/auth');
                }
              }}
              role="button"
              tabIndex={0}
              aria-label="Go to Staff Dashboard or Auth"
            >
              <h3 className="text-lg font-semibold mb-2">{t('staff_dashboard')}</h3>
              <p className="text-sm text-muted-foreground">
                View inventory levels and receive low-stock alerts
              </p>
            </div>
            <div
              className="p-6 rounded-lg border bg-card text-card-foreground cursor-pointer hover:shadow-lg transition"
              onClick={() => navigate('/viewer-dashboard')}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') navigate('/viewer-dashboard'); }}
              role="button"
              tabIndex={0}
              aria-label="Go to Viewer Dashboard"
            >
              <h3 className="text-lg font-semibold mb-2">{t('viewer_dashboard')}</h3>
              <p className="text-sm text-muted-foreground">
                Process sales and track customer purchases
              </p>
            </div>
          </div>

          {!user && (
            <div className="mt-12">
              <Button onClick={() => navigate('/auth')} size="lg">
                Get Started
              </Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
