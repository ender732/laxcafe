import { motion } from 'framer-motion';
import CoconutTreeLogo from '@/components/ui/CoconutTreeLogo';
import { useState, useEffect, useCallback } from 'react';
import { nanoid } from 'nanoid';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Palmtree, LogOut, Package, AlertTriangle, Search } from 'lucide-react';

interface InventoryItem {
  id: number;
  name: string;
  description: string | null;
  category: string | null;
  supplier: string | null;
  cost_per_unit: number;
  quantity: number;
  unit: string;
  threshold: number;
}

export default function StaffDashboard() {
  // Modal save handler for missing translation
  const handleAdminTranslationSave = () => {
    if (missingTranslation && adminTranslation.trim()) {
      i18n.addResource(missingTranslation.lang, 'inventory', `${missingTranslation.field}.${missingTranslation.value}`, adminTranslation.trim());
      setMissingTranslation(null);
      setAdminTranslation('');
    }
  };
  const { t, i18n } = useTranslation();
    const [language, setLanguage] = useState(i18n.language || 'es-DO'); // Dominican Spanish default
  // Discount code generation state
  const [discountValue, setDiscountValue] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [codeLoading, setCodeLoading] = useState(false);
  const [codeError, setCodeError] = useState('');

  const handleGenerateCode = async () => {
    setCodeLoading(true);
    setCodeError('');
    const code = nanoid(8).toUpperCase();
    const value = parseFloat(discountValue);
    if (!value || value <= 0) {
      setCodeError('Enter a valid discount value.');
      setCodeLoading(false);
      return;
    }
    // Save code to Supabase with staff UUID
    const { error } = await supabase
      .from('discount_codes')
      .insert({ code, value, used: false, created_by: profile?.id });
    if (error) {
      setCodeError('Failed to save code.');
      setCodeLoading(false);
      return;
    }
    setGeneratedCode(code);
    setCodeLoading(false);
  };
  const { signOut, profile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [filteredInventory, setFilteredInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchInventory = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('inventory')
        .select('*')
        .order('name');

      if (error) throw error;
      setInventory(data || []);
      setFilteredInventory(data || []);
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to load inventory',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  useEffect(() => {
    if (searchTerm) {
      const filtered = inventory.filter(item =>
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.category?.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredInventory(filtered);
    } else {
      setFilteredInventory(inventory);
    }
  }, [searchTerm, inventory]);

  const handleLogout = async () => {
  await signOut();
  navigate('/');
  };

  const lowStockItems = inventory.filter(item => item.quantity <= item.threshold);

  // Helper to get translated inventory fields
  const [missingTranslation, setMissingTranslation] = useState<{ key: string, field: string, value: string, lang: string } | null>(null);
  const [adminTranslation, setAdminTranslation] = useState('');
  const getTranslated = (type: 'name' | 'category' | 'description', value: string | null) => {
    if (!value) return '-';
    const key = `inventory.${type}.${value}`;
    const translated = i18n.getFixedT(language)(key);
    return translated === key ? value : translated;
  };

  // Redirect unauthenticated users to /auth
  if (!profile) {
  return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-yellow-100 via-white to-blue-100">
      <header className="border-b bg-card">
          <div className="container mx-auto px-4 py-2 flex justify-end">
            <select
              value={language}
              onChange={async e => {
                const newLang = e.target.value;
                setLanguage(newLang);
                i18n.changeLanguage(newLang);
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
      {/* Staff translation prompt modal */}
      {missingTranslation && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ duration: 0.4, type: 'spring', stiffness: 120 }}
          className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50"
        >
          <motion.div
            initial={{ boxShadow: '0 0 0px #fff' }}
            animate={{ boxShadow: '0 0 24px #00fff7, 0 0 48px #ff00cc' }}
            transition={{ duration: 0.8 }}
            className="w-96 rounded-xl p-6 neon-glow"
            style={{
              background: 'linear-gradient(135deg, #18181b 60%, #1a0033 100%)',
              border: '2px solid #ff00cc',
              boxShadow: '0 0 32px #ff00cc, 0 0 16px #00fff7',
            }}
          >
            <h2 className="text-lg font-bold mb-2 text-pink-400 drop-shadow-neon">{t('Missing Translation')}</h2>
            <p className="mb-2 text-cyan-200">{t('Missing translation description', { value: missingTranslation.value, field: missingTranslation.field, lang: missingTranslation.lang })}</p>
            <input
              className="border p-2 w-full mb-2 bg-black text-cyan-200 border-cyan-400 neon-glow"
              value={adminTranslation}
              onChange={e => setAdminTranslation(e.target.value)}
              placeholder={t('Enter translation')}
            />
            <div className="flex gap-2 justify-end mt-4">
              <button className="px-4 py-2 bg-pink-600 text-white rounded neon-glow" onClick={handleAdminTranslationSave}>{t('save')}</button>
              <button className="px-4 py-2 bg-gray-800 text-cyan-200 rounded neon-glow" onClick={() => setMissingTranslation(null)}>{t('cancel')}</button>
            </div>
          </motion.div>
        </motion.div>
      )}
      </header>
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CoconutTreeLogo size={32} />
            <div>
              <h1 className="text-2xl font-bold text-blue-700">{t('staff_dashboard')}</h1>
              <p className="text-sm text-blue-500">{t('welcome')}, {profile?.full_name}</p>
            </div>
          </div>
          <Button onClick={handleLogout} variant="ghost" size="sm" className="border-2 border-blue-300 text-blue-700 hover:bg-blue-100">
            <LogOut className="mr-2 h-4 w-4 text-blue-500" />
            {t('logout')}
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Discount Code Generation Card */}
        <Card className="mb-8">
          <CardHeader className="bg-blue-50 border-b border-blue-200">
            <CardTitle className="text-blue-700">{t('generate_discount_code')}</CardTitle>
            <CardDescription className="text-blue-500">{t('generate_one_time_code')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4 max-w-sm">
              <Input
                type="number"
                placeholder={t('discount_value_placeholder')}
                value={discountValue}
                onChange={e => setDiscountValue(e.target.value)}
                min={0.01}
                step={0.01}
                className="border-blue-300 focus:border-blue-500"
              />
              <Button onClick={handleGenerateCode} disabled={codeLoading || !discountValue} className="bg-yellow-400 hover:bg-yellow-500 text-blue-900 font-bold border-2 border-yellow-300">
                {codeLoading ? t('generating') : t('generate_code')}
              </Button>
              {generatedCode && (
                <div className="text-green-600 font-bold">{t('code')}: {generatedCode}</div>
              )}
              {codeError && (
                <div className="text-red-600">{codeError}</div>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 mb-8 md:grid-cols-3">
          <Card className="bg-white shadow-md border-yellow-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-yellow-50 border-b border-yellow-200">
              <CardTitle className="text-sm font-medium text-yellow-700">{t('total_items')}</CardTitle>
              <Package className="h-4 w-4 text-yellow-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-700">{inventory.length}</div>
              <p className="text-xs text-yellow-600 mt-1">{t('in_inventory')}</p>
            </CardContent>
          </Card>
          <Card className="bg-white shadow-md border-red-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-red-50 border-b border-red-200">
              <CardTitle className="text-sm font-medium text-red-700">{t('low_stock_alerts')}</CardTitle>
              <AlertTriangle className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-700">{lowStockItems.length}</div>
              <p className="text-xs text-red-600 mt-1">{t('need_reordering')}</p>
            </CardContent>
          </Card>
          <Card className="bg-white shadow-md border-blue-200">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-blue-50 border-b border-blue-200">
              <CardTitle className="text-sm font-medium text-blue-700">{t('categories')}</CardTitle>
              <Package className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-700">
                {new Set(inventory.map(item => item.category).filter(Boolean)).size}
              </div>
              <p className="text-xs text-blue-600 mt-1">{t('different_types')}</p>
            </CardContent>
          </Card>
        </div>

        {lowStockItems.length > 0 && (
          <Card className="mb-6 border-red-300 bg-red-50 shadow-md">
            <CardHeader className="bg-red-100 border-b border-red-300">
              <CardTitle className="flex items-center gap-2 text-red-700">
                <AlertTriangle className="h-5 w-5 text-red-500" />
                {t('low_stock_alerts')}
              </CardTitle>
              <CardDescription className="text-red-600">{t('need_reordered_soon')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {lowStockItems.map(item => (
                  <div key={item.id} className="flex justify-between items-center p-3 rounded-lg bg-white border border-red-200 shadow-sm">
                    <div>
                      <p className="font-medium text-red-700">
                        {getTranslated('name', item.name)}
                        {i18n.getFixedT(language)(`inventory.name.${item.name}`) === `inventory.name.${item.name}` && (
                          <Button variant="link" size="sm" onClick={() => setMissingTranslation({ key: `inventory.name.${item.name}`, field: 'name', value: item.name, lang: language })}>
                            {t('add_translation')}
                          </Button>
                        )}
                      </p>
                      <p className="text-sm text-red-600">
                        {getTranslated('category', item.category)}
                        {item.category && i18n.getFixedT(language)(`inventory.category.${item.category}`) === `inventory.category.${item.category}` && (
                          <Button variant="link" size="sm" onClick={() => setMissingTranslation({ key: `inventory.category.${item.category}`, field: 'category', value: item.category, lang: language })}>
                            {t('add_translation')}
                          </Button>
                        )}
                      </p>
                      {item.description && (
                        <p className="text-xs text-red-500">
                          {getTranslated('description', item.description)}
                          {i18n.getFixedT(language)(`inventory.description.${item.description}`) === `inventory.description.${item.description}` && (
                            <Button variant="link" size="sm" onClick={() => setMissingTranslation({ key: `inventory.description.${item.description}`, field: 'description', value: item.description, lang: language })}>
                              {t('add_translation')}
                            </Button>
                          )}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-red-700">{item.quantity} {item.unit}</p>
                      <p className="text-sm text-red-500">{t('threshold')}: {item.threshold}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="bg-yellow-50 border-b border-yellow-200">
            <CardTitle className="text-yellow-700">{t('inventory_overview')}</CardTitle>
            <CardDescription className="text-yellow-600">{t('view_only_inventory')}</CardDescription>
            <div className="relative mt-4">
              <Search className="absolute left-3 top-3 h-4 w-4 text-yellow-400" />
              <Input
                placeholder={t('search_inventory_placeholder')}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 border-yellow-300 focus:border-yellow-500"
              />
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8">Loading...</div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Supplier</TableHead>
                      <TableHead>Quantity</TableHead>
                      <TableHead>Unit</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredInventory.map((item) => (
                      <TableRow key={item.id} className={item.quantity <= item.threshold ? 'bg-red-50' : 'bg-blue-50'}>
                        <TableCell className={item.quantity <= item.threshold ? 'font-medium text-red-700' : 'font-medium text-blue-700'}>
                          {getTranslated('name', item.name)}
                          {i18n.getFixedT(language)(`inventory.name.${item.name}`) === `inventory.name.${item.name}` && (
                            <Button variant="link" size="sm" onClick={() => setMissingTranslation({ key: `inventory.name.${item.name}`, field: 'name', value: item.name, lang: language })}>
                              {t('add_translation')}
                            </Button>
                          )}
                        </TableCell>
                        <TableCell className={item.quantity <= item.threshold ? 'text-red-600' : 'text-blue-600'}>
                          {getTranslated('category', item.category)}
                          {item.category && i18n.getFixedT(language)(`inventory.category.${item.category}`) === `inventory.category.${item.category}` && (
                            <Button variant="link" size="sm" onClick={() => setMissingTranslation({ key: `inventory.category.${item.category}`, field: 'category', value: item.category, lang: language })}>
                              {t('add_translation')}
                            </Button>
                          )}
                        </TableCell>
                        <TableCell>{item.supplier || '-'}</TableCell>
                        <TableCell className={item.quantity <= item.threshold ? 'text-red-700 font-bold' : 'text-blue-700 font-bold'}>{item.quantity}</TableCell>
                        <TableCell>{item.unit}</TableCell>
                        <TableCell>
                          {item.quantity <= item.threshold ? (
                            <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                              <AlertTriangle className="h-4 w-4 text-red-500" />
                              {t('low_stock')}
                            </span>
                          ) : (
                            <span className="text-blue-700 font-medium">{t('in_stock')}</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredInventory.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                          No items found
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
