import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Palmtree } from 'lucide-react';
import CoconutTreeLogo from '@/components/ui/CoconutTreeLogo';
import { z } from 'zod';
import type { ZodError } from 'zod';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const signupSchema = loginSchema.extend({
  fullName: z.string().min(2, 'Name must be at least 2 characters').max(100),
});

export default function Auth() {
  const { t, i18n } = useTranslation();
  const [language, setLanguage] = useState(i18n.language || 'es-DO'); // Dominican Spanish default
  const [isLoading, setIsLoading] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [signupForm, setSignupForm] = useState({ email: '', password: '', fullName: '' });
  const { signIn, signUp, profile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'login' | 'signup'>('login');

  const [justLoggedIn, setJustLoggedIn] = useState(false);
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      loginSchema.parse(loginForm);
  } catch (error: unknown) {
      let message = 'Unknown error';
      if (error && typeof error === 'object' && 'errors' in error && Array.isArray((error as ZodError).errors)) {
        message = (error as ZodError).errors[0]?.message || message;
      }
      toast({
        variant: 'destructive',
        title: 'Validation Error',
        description: message,
      });
      return;
    }
    setIsLoading(true);
    const { error } = await signIn(loginForm.email, loginForm.password);
    setIsLoading(false);
    if (error) {
      toast({
        variant: 'destructive',
        title: 'Login Failed',
        description: error.message || 'Invalid credentials',
      });
    } else {
      setJustLoggedIn(true);
    }
  };
  // Route user to dashboard as soon as profile loads after login
  useEffect(() => {
    if (justLoggedIn && profile) {
      if (profile.role === 'admin') {
        navigate('/admin-dashboard');
      } else if (profile.role === 'staff') {
        navigate('/staff-dashboard');
      } else {
        navigate('/viewer-dashboard');
      }
      setJustLoggedIn(false);
    }
  }, [justLoggedIn, profile, navigate]);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      signupSchema.parse(signupForm);
  } catch (error: unknown) {
      let message = 'Unknown error';
      if (error && typeof error === 'object' && 'errors' in error && Array.isArray((error as ZodError).errors)) {
        message = (error as ZodError).errors[0]?.message || message;
      }
      toast({
        variant: 'destructive',
        title: 'Validation Error',
        description: message,
      });
      return;
    }

    setIsLoading(true);
    const { error } = await signUp(signupForm.email, signupForm.password, signupForm.fullName);
    setIsLoading(false);

    if (error) {
      if (error.message.includes('already registered')) {
        toast({
          variant: 'destructive',
          title: 'Signup Failed',
          description: 'This email is already registered. Please sign in instead.',
        });
      } else {
        toast({
          variant: 'destructive',
          title: 'Signup Failed',
          description: error.message,
        });
      }
    } else {
      toast({
        title: 'Success!',
        description: 'Please check your email to confirm your account.',
      });
      // Route to dashboard based on role (default to viewer after signup)
      navigate('/viewer');
    }
  };


  // Show loading spinner/message if just logged in and profile is not yet loaded
  if (justLoggedIn && !profile) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.8 }}
        transition={{ duration: 0.4, type: 'spring', stiffness: 120 }}
        className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-900 via-black to-gray-800 p-4"
      >
        <motion.div
          initial={{ boxShadow: '0 0 0px #fff' }}
          animate={{ boxShadow: '0 0 24px #00fff7, 0 0 48px #ff00cc' }}
          transition={{ duration: 0.8 }}
          className="w-full max-w-md rounded-xl p-6 neon-glow"
          style={{
            background: 'linear-gradient(135deg, #18181b 60%, #1a0033 100%)',
            border: '2px solid #00fff7',
            boxShadow: '0 0 32px #ff00cc, 0 0 16px #00fff7',
          }}
        >
          <div className="flex justify-center mb-4">
            <Palmtree className="h-12 w-12 text-green-600 drop-shadow-neon animate-spin-slow" />
          </div>
          <h2 className="text-2xl font-bold text-pink-400 drop-shadow-neon mb-2">Loading your dashboard...</h2>
          <p className="text-cyan-200">Please wait while we load your profile.</p>
        </motion.div>
      </motion.div>
    );
  }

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
          aria-label={t('select_language')}
        >
          <option value="es-DO">{t('esDO')}</option>
          <option value="en">{t('en')}</option>
          <option value="zh">{t('zh')}</option>
          <option value="ht">{t('ht')}</option>
        </select>
      </div>
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <CoconutTreeLogo size={48} />
          </div>
          <CardTitle className="text-2xl">{t('login_title')}</CardTitle>
          <CardDescription>{t('login_subtitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={v => setActiveTab(v as 'login' | 'signup')}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">{t('login_tab')}</TabsTrigger>
              <TabsTrigger value="signup">{t('signup_tab')}</TabsTrigger>
            </TabsList>
            <TabsContent value="login">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="login-email">{t('email_label')}</Label>
                  <Input
                    id="login-email"
                    type="email"
                    placeholder={t('email_placeholder')}
                    value={loginForm.email}
                    onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="login-password">{t('password_label')}</Label>
                  <Input
                    id="login-password"
                    type="password"
                    placeholder={t('password_placeholder')}
                    value={loginForm.password}
                    onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? t('signing_in') : t('sign_in')}
                </Button>
              </form>
            </TabsContent>
            <TabsContent value="signup">
              <form onSubmit={handleSignup} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signup-name">{t('full_name_label')}</Label>
                  <Input
                    id="signup-name"
                    type="text"
                    placeholder={t('full_name_placeholder')}
                    value={signupForm.fullName}
                    onChange={(e) => setSignupForm({ ...signupForm, fullName: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-email">{t('email_label')}</Label>
                  <Input
                    id="signup-email"
                    type="email"
                    placeholder={t('email_placeholder')}
                    value={signupForm.email}
                    onChange={(e) => setSignupForm({ ...signupForm, email: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password">{t('password_label')}</Label>
                  <Input
                    id="signup-password"
                    type="password"
                    placeholder={t('password_placeholder')}
                    value={signupForm.password}
                    onChange={(e) => setSignupForm({ ...signupForm, password: e.target.value })}
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? t('creating_account') : t('create_account')}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
