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
import Papa from 'papaparse';
import jsPDF from 'jspdf';
import { saveAs } from 'file-saver';

export default function AdminDashboard() {
  // State for missing translation prompt
  const [showTranslationModal, setShowTranslationModal] = useState(false);
  const [pendingMissing, setPendingMissing] = useState<{ key: string; value: string; type: string }[]>([]);
  const [translations, setTranslations] = useState<Record<string, string>>({});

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
  // Export type state for discount code log
  const [exportType, setExportType] = useState<'csv' | 'pdf'>('csv');

  // Export handler for discount code log
  const handleExport = () => {
    const exportData = discountCodes.map(code => ({
      Code: code.code,
      Amount: code.value,
      Used: code.used ? 'Yes' : 'No',
      Staff: code.staff_name || '-',
      CreatedAt: new Date(code.created_at).toLocaleString(),
    }));
    if (exportType === 'csv') {
      const csv = Papa.unparse(exportData);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      saveAs(blob, 'discount_codes.csv');
    } else if (exportType === 'pdf') {
      const doc = new jsPDF();
      doc.text('Discount Code Log', 10, 10);
  const y = 20;
      exportData.forEach((row, i) => {
        doc.text(Object.values(row).join(' | '), 10, y + i * 8);
      });
      doc.save('discount_codes.pdf');
    }
    // Add more formats if needed
  };
  // Helper to get translated inventory fields
  const getTranslated = (type: 'name' | 'category' | 'description', value: string | null) => {
    if (!value) return '-';
    const key = `inventory.${type}.${value}`;
    const translated = t(key);
    // If translation is missing and user is admin, add to pendingMissing
    if (translated === key && profile?.role === 'admin') {
      // Only add if not already pending and not already translated in translations state
      if (!pendingMissing.some(m => m.key === key) && !translations[key]) {
        setPendingMissing(prev => [...prev, { key, value, type }]);
      }
    }
    return translated === key ? value : translated;
  };

  // Effect to show missing translation prompt after render
  useEffect(() => {
    // No longer auto-open modal; admin can open via notification button
  }, [pendingMissing]);

  // (Removed misplaced code fragment)
  const [codePage, setCodePage] = useState(1);
  const codesPerPage = 10;
  const { t, i18n } = useTranslation();
  const [language, setLanguage] = useState('es-DO'); // Dominican Spanish default
  const { signOut, profile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  // Discount code log state
  const [discountCodes, setDiscountCodes] = useState<DiscountCode[]>([]);
  const paginatedCodes = discountCodes.slice((codePage - 1) * codesPerPage, codePage * codesPerPage);
  const [codesLoading, setCodesLoading] = useState(true);

  const fetchDiscountCodes = useCallback(async () => {
    setCodesLoading(true);
    const { data, error } = await supabase
      .from('discount_codes')
      .select('id, code, value, used, created_at, created_by, profiles(full_name)')
      .order('created_at', { ascending: false });
    // Map staff name from profiles (handle array)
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

  // Inventory state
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

  const fetchInventory = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('inventory')
        .select('*')
        .order('name');
      if (error) throw error;
      setInventory(data || []);
    } catch (error: unknown) {
      toast({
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
    const interval = setInterval(() => {
      fetchInventory();
    }, 1000);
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

  if (!profile) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }
  if (profile.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Immediately close dialog and reset form to avoid UI hang
    setIsDialogOpen(false);
    resetForm();
    try {
      const itemData = {
        name: formData.name,
        description: formData.description || null,
        sku: formData.sku || null,
        category: formData.category || null,
        supplier: formData.supplier || null,
        cost_per_unit: parseFloat(formData.cost_per_unit),
        quantity: parseInt(formData.quantity),
        unit: formData.unit,
        threshold: parseInt(formData.threshold),
        updated_at: new Date().toISOString(),
      };
      let newItemId;
      if (editingItem) {
        const { error } = await supabase
          .from('inventory')
          .update(itemData)
          .eq('id', editingItem.id);
        if (error) throw error;
        newItemId = editingItem.id;
        if (formData.addToMenu) {
          const menuItemData = {
            name: formData.name,
            description: formData.description,
            category: formData.category,
            price: parseFloat(formData.cost_per_unit),
            is_active: true,
            inventory_id: newItemId,
          };
          await supabase
            .from('menu_items')
            .upsert([menuItemData], { onConflict: 'inventory_id' });
        }
        toast({ title: 'Success', description: 'Item updated successfully' });
      } else {
        const { error, data } = await supabase
          .from('inventory')
          .insert(itemData)
          .select()
          .single();
        if (error) throw error;
        newItemId = data.id;
        if (formData.addToMenu) {
          const menuItemData = {
            name: formData.name,
            description: formData.description,
            category: formData.category,
            price: parseFloat(formData.cost_per_unit),
            is_active: true,
            inventory_id: newItemId,
          };
          await supabase
            .from('menu_items')
            .insert(menuItemData);
        }
        toast({ title: 'Success', description: 'Item added successfully' });
      }
      fetchInventory();
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error instanceof Error ? error.message : 'An error occurred',
      });
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this item?')) return;
    try {
      const { error } = await supabase
        .from('inventory')
        .delete()
        .eq('id', id);
      if (error) throw error;
      toast({ title: 'Success', description: 'Item deleted successfully' });
      fetchInventory();
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error instanceof Error ? error.message : 'An error occurred',
      });
    }
  };

  const handleEdit = (item: InventoryItem) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      description: item.description || '',
      sku: item.sku || '',
      category: item.category || '',
      supplier: item.supplier || '',
      cost_per_unit: item.cost_per_unit.toString(),
      quantity: item.quantity.toString(),
      unit: item.unit,
      threshold: item.threshold.toString(),
      addToMenu: false,
    });
    setIsDialogOpen(true);
  };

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

  const handleLogout = async () => {
    await signOut();
    navigate('/auth');
  };

  const lowStockItems = inventory.filter(item => item.quantity <= item.threshold);

  return (
    <div className="min-h-screen bg-background">
      {/* Notification button for missing translations */}
      {profile?.role === 'admin' && pendingMissing.length > 0 && (
        <div className="fixed top-4 right-6 z-50">
          <Button
            variant="outline"
            size="icon"
            className="rounded-full shadow-lg bg-primary text-white hover:bg-primary/80 transition"
            onClick={() => setShowTranslationModal(true)}
            aria-label="Missing Translations"
          >
            <span className="relative flex items-center">
              <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-bell"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
              <span className="absolute -top-1 -right-1 bg-destructive text-white rounded-full px-2 text-xs font-bold">{pendingMissing.length}</span>
            </span>
          </Button>
        </div>
      )}
      {/* Modal for missing translations (table view) */}
      {showTranslationModal && (
        <Dialog open={true} onOpenChange={setShowTranslationModal}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Missing Translations</DialogTitle>
              <DialogDescription>
                Enter translations for the following inventory/category fields in <b>{i18n.language}</b>.
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={async e => {
                e.preventDefault();
                // Save all entered translations and remove from pendingMissing
                let updatedPending = [...pendingMissing];
                Object.entries(translations).forEach(([key, value]) => {
                  if (value.trim()) {
                    i18n.addResource(i18n.language, 'inventory', key, value.trim());
                    // Remove from pendingMissing
                    updatedPending = updatedPending.filter(m => m.key !== key);
                  }
                });
                setPendingMissing(updatedPending);
                setTranslations({});
                setShowTranslationModal(false);
                toast({ title: 'Translations added', description: 'All entered translations have been saved.' });
              }}
              className="space-y-4"
            >
              <div className="overflow-x-auto">
                <table className="min-w-full border rounded-md">
                  <thead>
                    <tr className="bg-muted">
                      <th className="px-4 py-2 text-left">Field</th>
                      <th className="px-4 py-2 text-left">Current Value</th>
                      <th className="px-4 py-2 text-left">Translation ({i18n.language})</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingMissing.map((item, idx) => (
                      <tr key={item.key} className="border-b">
                        <td className="px-4 py-2 font-medium">{item.type}</td>
                        <td className="px-4 py-2">{item.value}</td>
                        <td className="px-4 py-2">
                          <Input
                            value={translations[item.key] || ''}
                            onChange={e => setTranslations(t => ({ ...t, [item.key]: e.target.value }))}
                            placeholder={`Enter translation for ${item.value}`}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex gap-2 justify-end mt-4">
                <Button type="button" variant="outline" onClick={() => setShowTranslationModal(false)}>
                  Close
                </Button>
                <Button type="submit">Save All</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Palmtree className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">{t('admin_dashboard')}</h1>
              <p className="text-sm text-muted-foreground">Welcome, {profile?.full_name}</p>
            </div>
          </div>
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
          <Button onClick={handleLogout} variant="ghost" size="sm">
            <LogOut className="mr-2 h-4 w-4" />
            Logout
          </Button>
        </div>
      </header>
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Palmtree className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">{t('admin_dashboard')}</h1>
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
        {/* Dashboard Cards */}
        <div className="grid gap-6 mb-8 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Items</CardTitle>
              <Package className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{inventory.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Low Stock Alerts</CardTitle>
              <Package className="h-4 w-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive">{lowStockItems.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Value</CardTitle>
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
            <CardTitle>Discount Code Log</CardTitle>
            <CardDescription>Review all generated discount codes, staff, and amounts</CardDescription>
          </CardHeader>
          <CardContent>
            {/* Export Dropdown and Button (restored here) */}
            <div className="flex gap-2 mb-4 justify-end">
              <select
                value={exportType}
                onChange={e => setExportType(e.target.value as 'csv' | 'pdf')}
                className="border rounded px-2 py-1 text-sm"
                aria-label="Export file type"
              >
                <option value="csv">CSV</option>
                <option value="pdf">PDF</option>
              </select>
              <Button onClick={handleExport} variant="outline" size="sm">Export</Button>
            </div>
            {codesLoading ? (
              <div className="py-8 text-center">Loading codes...</div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Code</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Used</TableHead>
                        <TableHead>Created By</TableHead>
                        <TableHead>Created At</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedCodes.map(code => (
                        <TableRow key={code.id}>
                          <TableCell className="font-bold">{code.code}</TableCell>
                          <TableCell>${code.value.toFixed(2)}</TableCell>
                          <TableCell>{code.used ? 'Yes' : 'No'}</TableCell>
                          <TableCell>{code.staff_name || code.created_by || '-'}</TableCell>
                          <TableCell>{new Date(code.created_at).toLocaleString()}</TableCell>
                        </TableRow>
                      ))}
                      {discountCodes.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                            No codes found
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
                {/* Pagination Controls */}
                <div className="flex justify-between items-center mt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={codePage === 1}
                    onClick={() => setCodePage(codePage - 1)}
                  >
                    Previous
                  </Button>
                  <span>Page {codePage} of {Math.max(1, Math.ceil(discountCodes.length / codesPerPage))}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={codePage >= Math.ceil(discountCodes.length / codesPerPage)}
                    onClick={() => setCodePage(codePage + 1)}
                  >
                    Next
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
                <CardTitle>Inventory Management</CardTitle>
                <CardDescription>Manage your coffee shop inventory</CardDescription>
              </div>
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button onClick={resetForm}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add Item
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>{editingItem ? 'Edit Item' : 'Add New Item'}</DialogTitle>
                    <DialogDescription>
                      {editingItem ? 'Update inventory item details' : 'Add a new item to your inventory'}
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="name">Name *</Label>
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
                        <Label htmlFor="addToMenu">Add to Menu</Label>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="sku">SKU</Label>
                        <Input
                          id="sku"
                          value={formData.sku}
                          onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="description">Description</Label>
                      <Input
                        id="description"
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="category">Category</Label>
                        <Input
                          id="category"
                          value={formData.category}
                          onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="supplier">Supplier</Label>
                        <Input
                          id="supplier"
                          value={formData.supplier}
                          onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="cost">Cost per Unit *</Label>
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
                        <Label htmlFor="unit">Unit *</Label>
                        <Input
                          id="unit"
                          placeholder="kg, g, l, ml, pcs"
                          value={formData.unit}
                          onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="quantity">Quantity *</Label>
                        <Input
                          id="quantity"
                          type="number"
                          value={formData.quantity}
                          onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="threshold">Low Stock Threshold *</Label>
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
                        Cancel
                      </Button>
                      <Button type="submit">
                        {editingItem ? 'Update' : 'Add'} Item
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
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
                      <TableHead>Quantity</TableHead>
                      <TableHead>Unit</TableHead>
                      <TableHead>Cost</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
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
                            <span className="text-destructive font-medium">{t('low_stock')}</span>
                          ) : (
                            <span className="text-accent">{t('in_stock')}</span>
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
                          No inventory items found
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

