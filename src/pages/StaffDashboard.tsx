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
    navigate('/auth');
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
    return <Navigate to="/auth" replace />;
  }

  return (
    <div className="min-h-screen bg-background">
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
        <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded shadow-lg w-96">
            <h2 className="text-lg font-bold mb-2">{t('Missing Translation')}</h2>
            <p className="mb-2">{t('Missing translation description', { value: missingTranslation.value, field: missingTranslation.field, lang: missingTranslation.lang })}</p>
            <input
              className="border p-2 w-full mb-2"
              value={adminTranslation}
              onChange={e => setAdminTranslation(e.target.value)}
              placeholder={t('Enter translation')}
            />
            <div className="flex gap-2 justify-end">
              <button className="px-4 py-2 bg-blue-600 text-white rounded" onClick={handleAdminTranslationSave}>{t('save')}</button>
              <button className="px-4 py-2 bg-gray-300 rounded" onClick={() => setMissingTranslation(null)}>{t('cancel')}</button>
            </div>
          </div>
        </div>
      )}
      </header>
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Palmtree className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">{t('staff_dashboard')}</h1>
              <p className="text-sm text-muted-foreground">Welcome, {profile?.full_name}</p>
            </div>
          </div>
          <Button onClick={handleLogout} variant="ghost" size="sm">
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Discount Code Generation Card */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Generate Discount Code</CardTitle>
            <CardDescription>Generate a one-time code for viewers to use at POS</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-4 max-w-sm">
              <Input
                type="number"
                placeholder="Discount value ($)"
                value={discountValue}
                onChange={e => setDiscountValue(e.target.value)}
                min={0.01}
                step={0.01}
              />
              <Button onClick={handleGenerateCode} disabled={codeLoading || !discountValue}>
                {codeLoading ? 'Generating...' : 'Generate Code'}
              </Button>
              {generatedCode && (
                <div className="text-green-600 font-bold">Code: {generatedCode}</div>
              )}
              {codeError && (
                <div className="text-red-600">{codeError}</div>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 mb-8 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Items</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{inventory.length}</div>
              <p className="text-xs text-muted-foreground mt-1">In inventory</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Low Stock Alerts</CardTitle>
              <AlertTriangle className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{lowStockItems.length}</div>
              <p className="text-xs text-muted-foreground mt-1">Need reordering</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Categories</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {new Set(inventory.map(item => item.category).filter(Boolean)).size}
              </div>
              <p className="text-xs text-muted-foreground mt-1">Different types</p>
            </CardContent>
          </Card>
        </div>

        {lowStockItems.length > 0 && (
          <Card className="mb-6 border-destructive">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-5 w-5" />
                Low Stock Alerts
              </CardTitle>
              <CardDescription>These items need to be reordered soon</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {lowStockItems.map(item => (
                  <div key={item.id} className="flex justify-between items-center p-3 rounded-lg bg-muted">
                    <div>
                      <p className="font-medium">
                        {getTranslated('name', item.name)}
                        {i18n.getFixedT(language)(`inventory.name.${item.name}`) === `inventory.name.${item.name}` && (
                          <Button variant="link" size="sm" onClick={() => setMissingTranslation({ key: `inventory.name.${item.name}`, field: 'name', value: item.name, lang: language })}>
                            {t('add_translation')}
                          </Button>
                        )}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {getTranslated('category', item.category)}
                        {item.category && i18n.getFixedT(language)(`inventory.category.${item.category}`) === `inventory.category.${item.category}` && (
                          <Button variant="link" size="sm" onClick={() => setMissingTranslation({ key: `inventory.category.${item.category}`, field: 'category', value: item.category, lang: language })}>
                            {t('add_translation')}
                          </Button>
                        )}
                      </p>
                      {item.description && (
                        <p className="text-xs text-muted-foreground">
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
                      <p className="font-medium text-destructive">{item.quantity} {item.unit}</p>
                      <p className="text-sm text-muted-foreground">Threshold: {item.threshold}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Inventory Overview</CardTitle>
            <CardDescription>View-only access to inventory levels</CardDescription>
            <div className="relative mt-4">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search inventory..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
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
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">
                          {getTranslated('name', item.name)}
                          {i18n.getFixedT(language)(`inventory.name.${item.name}`) === `inventory.name.${item.name}` && (
                            <Button variant="link" size="sm" onClick={() => setMissingTranslation({ key: `inventory.name.${item.name}`, field: 'name', value: item.name, lang: language })}>
                              {t('add_translation')}
                            </Button>
                          )}
                        </TableCell>
                        <TableCell>
                          {getTranslated('category', item.category)}
                          {item.category && i18n.getFixedT(language)(`inventory.category.${item.category}`) === `inventory.category.${item.category}` && (
                            <Button variant="link" size="sm" onClick={() => setMissingTranslation({ key: `inventory.category.${item.category}`, field: 'category', value: item.category, lang: language })}>
                              {t('add_translation')}
                            </Button>
                          )}
                        </TableCell>
                        <TableCell>{item.supplier || '-'}</TableCell>
                        <TableCell>{item.quantity}</TableCell>
                        <TableCell>{item.unit}</TableCell>
                        <TableCell>
                          {item.quantity <= item.threshold ? (
                            <span className="inline-flex items-center gap-1 text-destructive font-medium">
                              <AlertTriangle className="h-4 w-4" />
                              {t('low_stock')}
                            </span>
                          ) : (
                            <span className="text-accent font-medium">{t('in_stock')}</span>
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
