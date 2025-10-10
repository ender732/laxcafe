import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Palmtree, LogOut, Plus, Pencil, Trash2, Package } from 'lucide-react';
import CoconutTreeLogo from '@/components/ui/CoconutTreeLogo';
import gsap from 'gsap';
import { motion } from 'framer-motion';
import Papa from 'papaparse';
import jsPDF from 'jspdf';
import { saveAs } from 'file-saver';

export default function AdminDashboard() {
  // Hooks and constants (industry standard: all at top)
  const { t, i18n } = useTranslation();
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [language, setLanguage] = useState(i18n.language);
  const [codePage, setCodePage] = useState(1);
  const codesPerPage = 10;
  const [discountCodes, setDiscountCodes] = useState<DiscountCode[]>([]);
  const [codesLoading, setCodesLoading] = useState(true);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    sku: '',
    category: '',
    supplier: '',
    cost_per_unit: '',
    quantity: '',
    unit: '',
    threshold: '',
    addToMenu: false,
  });
  const [missingTranslation, setMissingTranslation] = useState<{ key: string, field: string, value: string, lang: string } | null>(null);
  const [adminTranslation, setAdminTranslation] = useState('');

  // Constants
  const libreTranslateUrl = 'https://libretranslate.de/translate';
  const dropdownToLibre = (code: string) => {
    switch (code) {
      case 'es-DO': return 'es';
      case 'en': return 'en';
      case 'zh': return 'zh';
      case 'ht': return 'ht';
      default: return 'es';
    }
  };
  // useEffect for profileForm sync
  useEffect(() => {
    if (profile) {
      setProfileForm({
        fullName: typeof profile.full_name === 'string' ? profile.full_name : '',
        email: typeof profile.email === 'string' ? profile.email : '',
        avatarUrl: typeof profile.avatar_url === 'string' ? profile.avatar_url : '',
      });
    }
  }, [profile]);
  // Reset form for add/edit dialog
  const resetForm = () => {
    setEditingItem(null);
    setFormData({
      name: '',
      description: '',
      sku: '',
      category: '',
      supplier: '',
      cost_per_unit: '',
      quantity: '',
      unit: '',
      threshold: '',
      addToMenu: false,
    });
  };

  // Handle add/edit submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { addToMenu, ...rest } = formData;
      const itemData = {
        ...rest,
        cost_per_unit: parseFloat(formData.cost_per_unit),
        quantity: parseInt(formData.quantity),
        threshold: parseInt(formData.threshold),
      };
      let inventoryId;
      if (editingItem) {
        // Update existing item
        const { data: updated, error } = await supabase
          .from('inventory')
          .update(itemData)
          .eq('id', editingItem.id)
          .select('id')
          .single();
        if (error) {
          toast.toast({ variant: 'destructive', title: 'Inventory Error', description: error.message || JSON.stringify(error) });
          throw error;
        }
        inventoryId = editingItem.id;
        toast.toast({ title: 'Item updated', description: itemData.name });
      } else {
        // Add new item
        const { data: inserted, error } = await supabase
          .from('inventory')
          .insert([itemData])
          .select('id')
          .single();
        if (error) {
          toast.toast({ variant: 'destructive', title: 'Inventory Error', description: error.message || JSON.stringify(error) });
          throw error;
        }
        inventoryId = inserted.id;
        toast.toast({ title: 'Item added', description: itemData.name });
      }

      // Only proceed to menu_items if inventory insert/update succeeded
      if (inventoryId) {
        if (addToMenu) {
          // Upsert menu_items row (create or update)
          const { data: menuItem, error: menuError } = await supabase
            .from('menu_items')
            .upsert([
              {
                inventory_id: inventoryId,
                name: itemData.name,
                description: itemData.description,
                category: itemData.category,
                price: itemData.cost_per_unit, // or use a separate price field if needed
                is_active: true,
              }
            ], { onConflict: 'inventory_id' });
          if (menuError) {
            toast.toast({ variant: 'destructive', title: 'Menu Error', description: menuError.message || JSON.stringify(menuError) });
            throw menuError;
          }
        } else {
          // Remove or deactivate from menu_items
          const { error: deactivateError } = await supabase
            .from('menu_items')
            .update({ is_active: false })
            .eq('inventory_id', inventoryId);
          if (deactivateError) {
            toast.toast({ variant: 'destructive', title: 'Menu Error', description: deactivateError.message || JSON.stringify(deactivateError) });
            throw deactivateError;
          }
        }
      }

      setIsDialogOpen(false);
      resetForm();
      fetchInventory();
    } catch (error: unknown) {
      // Error already handled above, but fallback in case
      toast.toast({ variant: 'destructive', title: 'Error', description: error instanceof Error ? error.message : JSON.stringify(error) });
    } finally {
      setLoading(false);
    }
  };

  // Edit inventory item
  const handleEdit = (item: InventoryItem) => {
    setEditingItem(item);
    // Check if item is in menu_items and active
    const checkMenu = async () => {
      const { data: menuItem } = await supabase
        .from('menu_items')
        .select('is_active')
        .eq('inventory_id', item.id)
        .single();
      setFormData({
        name: item.name || '',
        description: item.description || '',
        sku: item.sku || '',
        category: item.category || '',
        supplier: item.supplier || '',
        cost_per_unit: item.cost_per_unit.toString(),
        quantity: item.quantity.toString(),
        unit: item.unit || '',
        threshold: item.threshold.toString(),
        addToMenu: !!menuItem?.is_active,
      });
      setIsDialogOpen(true);
    };
    checkMenu();
  };

  // Delete inventory item
  const handleDelete = async (id: number) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('inventory')
        .delete()
        .eq('id', id);
      if (error) throw error;
  toast.toast({ title: 'Item deleted' });
      fetchInventory();
    } catch (error: unknown) {
  toast.toast({ variant: 'destructive', title: 'Error', description: error instanceof Error ? error.message : 'Unknown error' });
    } finally {
      setLoading(false);
    }
  };

  interface InventoryItem {
    id: number;
    name: string;
    description: string | null;
    sku: string | null;
    category: string | null;
    supplier: string | null;
    cost_per_unit: number;
    quantity: number;
    unit: string;
    threshold: number;
    waste: number;
  }

  interface DiscountCode {
    id: number;
    code: string;
    value: number;
    used: boolean;
    created_at: string;
    created_by: string | null;
    profiles?: { full_name: string }[];
    staff_name?: string | null;
  }

  // (Removed duplicate useTranslation hook)
  // Export type state for discount code log and inventory
  const [exportType, setExportType] = useState<'csv' | 'pdf'>('csv');
  const [inventoryExportType, setInventoryExportType] = useState<'csv' | 'pdf'>('csv');

  // Export handler for discount code log
  const handleExport = () => {
    const columns = ['Code', 'Amount', 'Used', 'Staff', 'CreatedAt'];
    const colWidths = [40, 30, 22, 45, 45];
    const startX = 10;
    const rowHeight = 10;
    const headerFontSize = 13;
    const cellFontSize = 11;
    const maxCellLength = 18;
    const exportData = discountCodes.map(code => ([
      code.code,
      code.value,
      code.used ? 'Yes' : 'No',
      code.staff_name || '-',
      new Date(code.created_at).toLocaleString(),
    ]));
    if (exportType === 'csv') {
      const csv = Papa.unparse({
        fields: columns,
        data: exportData,
      });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      saveAs(blob, 'discount_codes.csv');
    } else if (exportType === 'pdf') {
      const doc = new jsPDF();
      doc.setFont('courier', 'normal');
      doc.setFontSize(14);
      doc.text('Discount Code Log', startX, 12);
      let y = 24;
      // Table header
      doc.setFont('courier', 'bold');
      doc.setFontSize(headerFontSize);
      let x = startX;
      columns.forEach((col, i) => {
        doc.text(col, x, y, { baseline: 'middle' });
        x += colWidths[i];
      });
      y += rowHeight - 3;
      doc.setFont('courier', 'normal');
      doc.setFontSize(cellFontSize);
      // Draw line under header
      doc.line(startX, y, startX + colWidths.reduce((a, b) => a + b, 0) - 5, y);
      y += 5;
      // Table rows with alternating shading
      exportData.forEach((row, rowIdx) => {
        x = startX;
        // Alternating row background
        if (rowIdx % 2 === 1) {
          doc.setFillColor(240, 240, 240);
          doc.rect(startX, y - rowHeight + 2, colWidths.reduce((a, b) => a + b, 0) - 5, rowHeight, 'F');
        }
        row.forEach((cell, i) => {
          let cellText = String(cell);
          if (cellText.length > maxCellLength) {
            cellText = cellText.slice(0, maxCellLength - 3) + '...';
          }
          doc.text(cellText, x, y, { baseline: 'middle' });
          x += colWidths[i];
        });
        y += rowHeight;
      });
      doc.save('discount_codes.pdf');
    }
  };

  // Export handler for inventory
  const handleInventoryExport = () => {
    const columns = ['Name', 'Description', 'SKU', 'Category', 'Supplier', 'CostPerUnit', 'Quantity', 'Unit', 'Threshold', 'Waste'];
    // Wider columns for clarity
    const colWidths = [38, 50, 25, 32, 32, 32, 25, 25, 32, 25];
    const startX = 10;
    const rowHeight = 10;
    const headerFontSize = 13;
    const cellFontSize = 11;
    const maxCellLength = 18;
    const exportData = inventory.map(item => ([
      item.name,
      item.description || '',
      item.sku || '',
      item.category || '',
      item.supplier || '',
      item.cost_per_unit,
      item.quantity,
      item.unit,
      item.threshold,
      item.waste,
    ]));
    if (inventoryExportType === 'csv') {
      const csv = Papa.unparse({
        fields: columns,
        data: exportData,
      });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      saveAs(blob, 'inventory.csv');
    } else if (inventoryExportType === 'pdf') {
      const doc = new jsPDF();
      doc.setFont('courier', 'normal');
      doc.setFontSize(14);
      doc.text('Inventory Export', startX, 12);
      let y = 24;
      // Table header
      doc.setFont('courier', 'bold');
      doc.setFontSize(headerFontSize);
      let x = startX;
      columns.forEach((col, i) => {
        doc.text(col, x, y, { baseline: 'middle' });
        x += colWidths[i];
      });
      y += rowHeight - 3;
      doc.setFont('courier', 'normal');
      doc.setFontSize(cellFontSize);
      // Draw line under header
      doc.line(startX, y, startX + colWidths.reduce((a, b) => a + b, 0) - 5, y);
      y += 5;
      // Table rows with alternating shading
      exportData.forEach((row, rowIdx) => {
        x = startX;
        // Alternating row background
        if (rowIdx % 2 === 1) {
          doc.setFillColor(240, 240, 240);
          doc.rect(startX, y - rowHeight + 2, colWidths.reduce((a, b) => a + b, 0) - 5, rowHeight, 'F');
        }
        row.forEach((cell, i) => {
          let cellText = String(cell);
          if (cellText.length > maxCellLength) {
            cellText = cellText.slice(0, maxCellLength - 3) + '...';
          }
          doc.text(cellText, x, y, { baseline: 'middle' });
          x += colWidths[i];
        });
        y += rowHeight;
      });
      doc.save('inventory.pdf');
    }
  };
  // Helper to get translated inventory fields
  // Helper to get translated inventory fields, always check Spanish first
  // Helper to get translated inventory fields (simple fallback)
  const getTranslated = (type: 'name' | 'category' | 'description', value: string | null) => {
    if (!value) return t('common.na');
    const key = `inventory.${type}.${value}`;
    const translated = i18n.getFixedT(i18n.language)(key);
    return translated !== key ? translated : value;
  };

  // Effect to show missing translation prompt after render
  // Profile modal state and handler (single correct version)
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({
  fullName: typeof profile?.full_name === 'string' ? profile.full_name : '',
  email: typeof profile?.email === 'string' ? profile.email : '',
  avatarUrl: typeof profile?.avatar_url === 'string' ? profile.avatar_url : '',
  });
  useEffect(() => {
    if (profile) {
      setProfileForm({
        fullName: typeof profile.full_name === 'string' ? profile.full_name : '',
        email: typeof profile.email === 'string' ? profile.email : '',
        avatarUrl: typeof profile.avatar_url === 'string' ? profile.avatar_url : '',
      });
    }
  }, [profile]);
  const handleProfileSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: profileForm.fullName,
          email: profileForm.email,
          avatar_url: profileForm.avatarUrl,
        })
        .eq('id', profile.id);
      if (error) throw error;
      toast.toast({ title: t('Profile updated'), description: t('Your personal information was saved.') });
      setIsProfileModalOpen(false);
    } catch (err) {
      toast.toast({ variant: 'destructive', title: t('Error'), description: err instanceof Error ? err.message : t('Failed to update profile') });
    }
  };

  // Translate and update i18n resources for inventory fields
  const translateAndUpdate = async (lang: string) => {
    const target = dropdownToLibre(lang);
    for (const item of inventory) {
      for (const field of ['name', 'description', 'category']) {
        const value = item[field as keyof typeof item];
        if (typeof value === 'string' && value.trim()) {
          const key = `inventory.${field}.${value}`;
          // Only translate if not already present
          const existing = i18n.getFixedT(lang)(key);
          if (existing === key) {
            try {
              const res = await fetch(libreTranslateUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ q: value, source: 'es', target, format: 'text' })
              });
              const data = await res.json();
              if (data.translatedText) {
                i18n.addResource(lang, 'inventory', `${field}.${value}`, data.translatedText);
              }
            } catch (err) {
              // Ignore translation errors
            }
          }
        }
      }
    }
  };

  // Discount code log pagination
  const paginatedCodes = discountCodes.slice((codePage - 1) * codesPerPage, codePage * codesPerPage);

  // Fetch discount codes
  const fetchDiscountCodes = useCallback(async () => {
    setCodesLoading(true);
    const { data, error } = await supabase
      .from('discount_codes')
      .select('id, code, value, used, created_at, created_by, profiles(full_name)')
      .order('created_at', { ascending: false });
    const codesWithStaff = (data || []).map((code: DiscountCode) => ({
      ...code,
      staff_name: Array.isArray(code.profiles) && code.profiles.length > 0 ? code.profiles[0].full_name : null,
    }));
    setDiscountCodes(codesWithStaff);
    setCodesLoading(false);
  }, []);
  useEffect(() => {
    fetchDiscountCodes();
    const interval = setInterval(fetchDiscountCodes, 10000);
    return () => clearInterval(interval);
  }, [fetchDiscountCodes]);

  // Fetch inventory
  const fetchInventory = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('inventory')
        .select('*')
        .order('name');
      if (error) throw error;
      setInventory(data || []);
    } catch (error: unknown) {
      toast.toast({
        variant: 'destructive',
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to load inventory',
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);
  useEffect(() => {
    fetchInventory();
    const interval = setInterval(fetchInventory, 1000);
    const subscription = supabase
      .channel('inventory_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inventory' }, () => {
        fetchInventory();
      })
      .subscribe();
    return () => {
      clearInterval(interval);
      supabase.removeChannel(subscription);
    };
  }, [fetchInventory]);

  // Show loading spinner while profile is loading
  if (profile === undefined || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }
  if (!profile) {
  return <Navigate to="/" replace />;
  }
  if (profile.role !== 'admin') {
  return <Navigate to="/" replace />;
  }

  // Modal save handler
  const handleAdminTranslationSave = () => {
    if (missingTranslation && adminTranslation.trim()) {
      i18n.addResource(missingTranslation.lang, 'inventory', `${missingTranslation.field}.${missingTranslation.value}`, adminTranslation.trim());
      setMissingTranslation(null);
      setAdminTranslation('');
      translateAndUpdate(missingTranslation.lang);
    }
  };

  // Clean return block
  return (
    <>
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-black to-gray-800">
        <header className="border-b bg-black shadow-lg">
          <div className="container mx-auto px-4 py-4 flex items-center justify-between">
            <motion.div
              initial={{ opacity: 0, y: -40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, ease: 'easeOut' }}
              className="flex items-center gap-3"
            >
              <CoconutTreeLogo size={40} />
              <div>
                <motion.h1
                  initial={{ scale: 0.8, textShadow: '0 0 0px #fff' }}
                  animate={{ scale: 1, textShadow: '0 0 16px #00fff7, 0 0 32px #ff00cc' }}
                  transition={{ duration: 1, type: 'spring', stiffness: 120 }}
                  className="text-4xl font-extrabold text-pink-400 tracking-widest neon-glow"
                >
                  {t('Administration Dashboard')}
                </motion.h1>
                <motion.p
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.5, duration: 0.7 }}
                  className="text-lg text-cyan-300 font-mono"
                >
                  {t('La Grande Cafeteria', { name: profile?.full_name })}
                </motion.p>
              </div>
            </motion.div>
            <div className="flex items-center gap-4">
              <Button onClick={() => setIsProfileModalOpen(true)} variant="outline" size="sm" className="border-pink-400 text-pink-300 neon-glow">
                {t('edit_profile')}
              </Button>
              <select
                value={language}
                onChange={async e => {
                  const newLang = e.target.value;
                  setLanguage(newLang);
                  await translateAndUpdate(newLang);
                  i18n.changeLanguage(newLang);
                }}
                className="border rounded px-2 py-1 text-sm bg-gray-900 text-cyan-300 border-cyan-400 neon-glow"
                aria-label={t('select_language')}
              >
                <option value="es-DO">{t('esDO')}</option>
                <option value="en">{t('en')}</option>
                <option value="zh">{t('zh')}</option>
                <option value="ht">{t('ht')}</option>
              </select>
              <Button onClick={async () => { await signOut(); navigate('/'); }} variant="ghost" size="sm" className="border-cyan-400 text-cyan-300 neon-glow">
                <LogOut className="mr-2 h-4 w-4 text-cyan-300" />
                {t('logout')}
              </Button>
            </div>
          </div>
        </header>
        <main className="container mx-auto px-4 py-8">
          {/* Dashboard Cards */}
          <div className="grid gap-6 mb-8 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{t('Total Items')}</CardTitle>
                <Package className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{inventory.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{t('Low Stock Alerts')}</CardTitle>
                <Package className="h-4 w-4 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-destructive">{inventory.filter(item => item.quantity <= item.threshold).length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{t('Total Value')}</CardTitle>
                <Package className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  ${inventory.reduce((sum, item) => sum + (item.cost_per_unit * item.quantity), 0).toFixed(2)}
                </div>
              </CardContent>
            </Card>
          </div>
          {/* Discount Code Log Card */}
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>{t('Discount Code Log')}</CardTitle>
              <CardDescription>{t('View and manage discount codes')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2 mb-4 justify-end">
                <select
                  value={exportType}
                  onChange={e => setExportType(e.target.value as 'csv' | 'pdf')}
                  className="border rounded px-2 py-1 text-sm"
                  aria-label={t('export_type')}
                >
                  <option value="csv">{t('export_csv')}</option>
                  <option value="pdf">{t('export_pdf')}</option>
                </select>
                <Button onClick={handleExport} variant="outline" size="sm">{t('export')}</Button>
              </div>
              {codesLoading ? (
                <div className="py-8 text-center">{t('Code Loading...')}</div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t('code')}</TableHead>
                          <TableHead>{t('amount')}</TableHead>
                          <TableHead>{t('used')}</TableHead>
                          <TableHead>{t('created_by')}</TableHead>
                          <TableHead>{t('created_at')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedCodes.map(code => (
                          <TableRow key={code.id}>
                            <TableCell className="font-bold">{code.code}</TableCell>
                            <TableCell>${code.value.toFixed(2)}</TableCell>
                            <TableCell>{code.used ? t('yes') : t('no')}</TableCell>
                            <TableCell>{
                              Array.isArray(code.profiles) && code.profiles.length > 0 && code.profiles[0].full_name
                                ? code.profiles[0].full_name
                                : code.created_by || t('unknown_user')
                            }</TableCell>
                            <TableCell>{new Date(code.created_at).toLocaleString()}</TableCell>
                          </TableRow>
                        ))}
                        {discountCodes.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                              {t('no_codes')}
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                  <div className="flex justify-between items-center mt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={codePage === 1}
                      onClick={() => setCodePage(codePage - 1)}
                    >
                      {t('previous')}
                    </Button>
                    <span>{t('page_of', { page: codePage, total: Math.max(1, Math.ceil(discountCodes.length / codesPerPage)) })}</span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={codePage >= Math.ceil(discountCodes.length / codesPerPage)}
                      onClick={() => setCodePage(codePage + 1)}
                    >
                      {t('next')}
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
          {/* Inventory Management Card */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>{t('Inventory Management')}</CardTitle>
                  <CardDescription>{t('Manage your inventory items')}</CardDescription>
                </div>
                <div className="flex gap-2 items-center">
                  <select
                    value={inventoryExportType}
                    onChange={e => setInventoryExportType(e.target.value as 'csv' | 'pdf')}
                    className="border rounded px-2 py-1 text-sm"
                    aria-label={t('export_type')}
                  >
                    <option value="csv">{t('export_csv')}</option>
                    <option value="pdf">{t('export_pdf')}</option>
                  </select>
                  <Button onClick={handleInventoryExport} variant="outline" size="sm">{t('export')}</Button>
                  <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                    <DialogTrigger asChild>
                      <Button onClick={resetForm}>
                        <Plus className="mr-2 h-4 w-4" />
                        {t('add_item')}
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle>{editingItem ? t('Edit Item') : t('Add New Item')}</DialogTitle>
                        <DialogDescription>
                          {editingItem ? t('Update item details') : t('Add item description')}
                        </DialogDescription>
                      </DialogHeader>
                      <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="name">{t('name_label')}</Label>
                            <Input
                              id="name"
                              value={formData.name}
                              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                              required
                            />
                          </div>
                          <div className="space-y-2 flex items-center gap-2">
                            <input
                              type="checkbox"
                              id="addToMenu"
                              checked={formData.addToMenu}
                              onChange={e => setFormData({ ...formData, addToMenu: e.target.checked })}
                            />
                            <Label htmlFor="addToMenu">{t('Add to Menu')}</Label>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="sku">{t('SKU')}</Label>
                            <Input
                              id="sku"
                              value={formData.sku}
                              onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="description">{t('Description')}</Label>
                          <Input
                            id="description"
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="category">{t('Category')}</Label>
                            <Input
                              id="category"
                              value={formData.category}
                              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="supplier">{t('Supplier')}</Label>
                            <Input
                              id="supplier"
                              value={formData.supplier}
                              onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="cost">{t('cost_label')}</Label>
                            <Input
                              id="cost"
                              type="number"
                              step="0.01"
                              value={formData.cost_per_unit}
                              onChange={(e) => setFormData({ ...formData, cost_per_unit: e.target.value })}
                              required
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="unit">{t('Unit')}</Label>
                            <Input
                              id="unit"
                              placeholder={t('Unit')}
                              value={formData.unit}
                              onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                              required
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor="quantity">{t('Quantity')}</Label>
                            <Input
                              id="quantity"
                              type="number"
                              value={formData.quantity}
                              onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                              required
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="threshold">{t('Threshold')}</Label>
                            <Input
                              id="threshold"
                              type="number"
                              value={formData.threshold}
                              onChange={(e) => setFormData({ ...formData, threshold: e.target.value })}
                              required
                            />
                          </div>
                        </div>
                        <div className="flex gap-2 justify-end">
                          <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                            {t('cancel')}
                          </Button>
                          <Button type="submit">
                            {editingItem ? t('Update Item') : t('Add Item')}
                          </Button>
                        </div>
                      </form>
                    </DialogContent>
                  </Dialog>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8">{t('loading')}</div>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('name')}</TableHead>
                        <TableHead>{t('category')}</TableHead>
                        <TableHead>{t('quantity')}</TableHead>
                        <TableHead>{t('unit')}</TableHead>
                        <TableHead>{t('cost')}</TableHead>
                        <TableHead>{t('status')}</TableHead>
                        <TableHead className="text-right">{t('actions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {inventory.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium">{getTranslated('name', item.name)}</TableCell>
                          <TableCell>{getTranslated('category', item.category)}</TableCell>
                          <TableCell>{item.quantity}</TableCell>
                          <TableCell>{item.unit}</TableCell>
                          <TableCell>${item.cost_per_unit.toFixed(2)}</TableCell>
                          <TableCell>
                            {item.quantity <= item.threshold ? (
                              <span className="text-destructive font-medium">{t('Low Stock')}</span>
                            ) : (
                              <span className="text-accent">{t('In Stock')}</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex gap-2 justify-end">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEdit(item)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDelete(item.id)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                      {inventory.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                            {t('no_inventory')}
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
      {/* Animated Profile Modal */}
      {isProfileModalOpen && (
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
              border: '2px solid #00fff7',
              boxShadow: '0 0 32px #ff00cc, 0 0 16px #00fff7',
            }}
          >
            <h2 className="text-lg font-bold mb-2 text-pink-400 drop-shadow-neon">{t('Edit Profile')}</h2>
            <form onSubmit={handleProfileSave} className="space-y-4">
              <div>
                <Label htmlFor="fullName" className="text-cyan-300">{t('Full Name')}</Label>
                <Input
                  id="fullName"
                  value={profileForm.fullName}
                  onChange={e => setProfileForm({ ...profileForm, fullName: e.target.value })}
                  required
                  className="bg-black text-cyan-200 border-cyan-400 neon-glow"
                />
              </div>
              <div>
                <Label htmlFor="email" className="text-cyan-300">{t('Email')}</Label>
                <Input
                  id="email"
                  value={profileForm.email}
                  onChange={e => setProfileForm({ ...profileForm, email: e.target.value })}
                  required
                  className="bg-black text-cyan-200 border-cyan-400 neon-glow"
                />
              </div>
              <div>
                <Label htmlFor="avatarUrl" className="text-cyan-300">{t('Avatar URL')}</Label>
                <Input
                  id="avatarUrl"
                  value={profileForm.avatarUrl}
                  onChange={e => setProfileForm({ ...profileForm, avatarUrl: e.target.value })}
                  className="bg-black text-cyan-200 border-cyan-400 neon-glow"
                />
              </div>
              <div className="flex gap-2 justify-end mt-4">
                <Button type="button" variant="outline" onClick={() => setIsProfileModalOpen(false)} className="border-pink-400 text-pink-300 neon-glow">{t('cancel')}</Button>
                <Button type="submit" className="border-cyan-400 text-cyan-300 neon-glow">{t('save')}</Button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
      {/* Animated Missing Translation Modal */}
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
    </>
  );
}
