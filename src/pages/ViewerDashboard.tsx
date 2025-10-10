

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Palmtree, ShoppingCart, Trash2, Plus, Minus } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function ViewerDashboard() {
  // Modal state for missing translation
  const [missingTranslation, setMissingTranslation] = useState<{ key: string, field: string, value: string, lang: string } | null>(null);
  const [adminTranslation, setAdminTranslation] = useState('');
  // Modal save handler for missing translation
  const handleAdminTranslationSave = () => {
    if (missingTranslation && adminTranslation.trim()) {
      i18n.addResource(missingTranslation.lang, 'menu', `${missingTranslation.field}.${missingTranslation.value}`, adminTranslation.trim());
      setMissingTranslation(null);
      setAdminTranslation('');
    }
  };
  interface MenuItem {
    id: number;
    name: string;
    description: string | null;
    category: string | null;
    price: number;
    is_active: boolean;
  }

  interface CartItem extends MenuItem {
    quantity: number;
  }

  const { t, i18n } = useTranslation();
  const [language, setLanguage] = useState(i18n.language || 'es-DO'); // Dominican Spanish default
  const { toast } = useToast();
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingPayment, setProcessingPayment] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [discount, setDiscount] = useState('0');
  const [discountCode, setDiscountCode] = useState('');
  const [discountCodeValid, setDiscountCodeValid] = useState(false);
  const [discountCodeError, setDiscountCodeError] = useState('');
  // Helper to get translated menu fields
  const getTranslated = (type: 'name' | 'category' | 'description', value: string | null) => {
    if (!value) return '';
    const key = `menu.${type}.${value}`;
    const translated = i18n.getFixedT(language)(key);
    if (translated === key) {
      setMissingTranslation({ key, field: type, value: value, lang: language });
      return value;
    }
    return translated;
  };


  useEffect(() => {
    const fetchMenuItems = async () => {
      try {
        const { data, error } = await supabase
          .from('menu_items')
          .select('*')
          .eq('is_active', true)
          .order('category', { ascending: true });

        if (error) throw error;
        setMenuItems(data || []);
      } catch (error: unknown) {
        toast({
          variant: 'destructive',
          title: 'Error',
          description: 'Failed to load menu items',
        });
      } finally {
        setLoading(false);
      }
    };
    fetchMenuItems();
  }, [toast]);

  const fetchMenuItems = async () => {
    try {
      const { data, error } = await supabase
        .from('menu_items')
        .select('*')
        .eq('is_active', true)
        .order('category', { ascending: true });

      if (error) throw error;
      setMenuItems(data || []);
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to load menu items',
      });
    } finally {
      setLoading(false);
    }
  };

  const addToCart = (item: MenuItem) => {
    const existingItem = cart.find(cartItem => cartItem.id === item.id);
    if (existingItem) {
      setCart(cart.map(cartItem =>
        cartItem.id === item.id
          ? { ...cartItem, quantity: cartItem.quantity + 1 }
          : cartItem
      ));
    } else {
      setCart([...cart, { ...item, quantity: 1 }]);
    }
  };

  const updateQuantity = (itemId: number, change: number) => {
    setCart(cart.map(item => {
      if (item.id === itemId) {
        const newQuantity = item.quantity + change;
        return newQuantity > 0 ? { ...item, quantity: newQuantity } : item;
      }
      return item;
    }).filter(item => item.quantity > 0));
  };

  const removeFromCart = (itemId: number) => {
    setCart(cart.filter(item => item.id !== itemId));
  };

  const calculateSubtotal = () => {
    return cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  };

  const calculateTotal = () => {
    const subtotal = calculateSubtotal();
    const discountAmount = discountCodeValid ? parseFloat(discount) || 0 : 0;
    return Math.max(0, subtotal - discountAmount);
  };

  const processSale = async () => {
    if (cart.length === 0) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Cart is empty',
      });
      return;
    }

    setProcessingPayment(true);
    try {
      const subtotal = calculateSubtotal();
      const discountAmount = discountCodeValid ? parseFloat(discount) || 0 : 0;
      const total = calculateTotal();

      // Insert sale
      const { data: saleData, error: saleError } = await supabase
        .from('sales')
        .insert({
          user_id: null, // viewer doesn't have account
          total: subtotal,
          discount: discountAmount,
          tax: 0,
          payment_method: paymentMethod,
          status: 'completed',
          discount_code: discountCodeValid ? discountCode : null,
        })
        .select()
        .single();

      if (saleError) throw saleError;

      // Mark discount code as used
      if (discountCodeValid && discountCode) {
        await supabase
          .from('discount_codes')
          .update({ used: true })
          .eq('code', discountCode);
      }

      // Insert sale items
      const saleItems = cart.map(item => ({
        sale_id: saleData.id,
        menu_item_id: item.id,
        quantity: item.quantity,
        price: item.price,
      }));

      const { error: itemsError } = await supabase
        .from('sale_items')
        .insert(saleItems);

      if (itemsError) throw itemsError;

      // Update inventory quantities
      for (const item of cart) {
        // Find inventory_id for this menu_item
        const { data: menuItemData, error: menuItemError } = await supabase
          .from('menu_items')
          .select('inventory_id')
          .eq('id', item.id)
          .single();
        if (menuItemError || !menuItemData?.inventory_id) continue;

        // Get current quantity
        const { data: inventoryData, error: inventoryError } = await supabase
          .from('inventory')
          .select('quantity')
          .eq('id', menuItemData.inventory_id)
          .single();
        if (inventoryError || typeof inventoryData?.quantity !== 'number') continue;

        const newQuantity = inventoryData.quantity - item.quantity;
        await supabase
          .from('inventory')
          .update({ quantity: newQuantity })
          .eq('id', menuItemData.inventory_id);
      }

      toast({
        title: 'Success!',
        description: `Sale completed. Total: $${total.toFixed(2)}`,
      });
      setCart([]);
      setDiscount('0');
      setDiscountCode('');
      setDiscountCodeValid(false);
      setDiscountCodeError('');
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to process sale',
      });
    } finally {
      setProcessingPayment(false);
    }
  };

  const groupedMenuItems = menuItems.reduce((acc, item) => {
    const category = item.category || 'Other';
    if (!acc[category]) acc[category] = [];
    acc[category].push(item);
    return acc;
  }, {} as Record<string, MenuItem[]>);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Palmtree className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">{t('pos_title')}</h1>
              <p className="text-sm text-muted-foreground">{t('pos_subtitle')}</p>
            </div>
          </div>
          {/* Viewer translation prompt modal */}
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
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Menu Items */}
          <div className="lg:col-span-2 space-y-6">
            {loading ? (
              <Card>
                <CardContent className="py-8 text-center">Loading menu...</CardContent>
              </Card>
            ) : (
              Object.entries(groupedMenuItems).map(([category, items]) => (
                <Card key={category}>
                  <CardHeader>
                    <CardTitle>{getTranslated('category', category)}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid sm:grid-cols-2 gap-4">
                      {items.map(item => (
                        <div
                          key={item.id}
                          className="p-4 rounded-lg border bg-card hover:bg-accent/10 transition-colors cursor-pointer"
                          onClick={() => addToCart(item)}
                        >
                          <div className="flex justify-between items-start mb-2">
                            <h3 className="font-semibold">{getTranslated('name', item.name)}</h3>
                            <span className="text-lg font-bold text-accent">${item.price.toFixed(2)}</span>
                          </div>
                          {item.description && (
                            <p className="text-sm text-muted-foreground">{getTranslated('description', item.description)}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          {/* Cart */}
          <div className="lg:col-span-1">
            <Card className="sticky top-4">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5" />
                  {t('current_order')}
                </CardTitle>
                <CardDescription>{t('cart_items', { count: cart.length })}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {cart.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground">{t('cart_empty')}</p>
                ) : (
                  <>
                    <div className="space-y-3 max-h-[300px] overflow-y-auto">
                      {cart.map(item => (
                        <div key={item.id} className="flex justify-between items-center p-3 rounded-lg bg-muted">
                          <div className="flex-1">
                            <p className="font-medium">{getTranslated('name', item.name)}</p>
                            <p className="text-sm text-muted-foreground">${item.price.toFixed(2)} each</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => updateQuantity(item.id, -1)}
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <span className="w-8 text-center font-medium">{item.quantity}</span>
                            <Button
                              variant="outline"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => updateQuantity(item.id, 1)}
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => removeFromCart(item.id)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-3 pt-4 border-t">
                      <div className="space-y-2">
                        <Label htmlFor="discountCode">{t('discount_code')}</Label>
                        <Input
                          id="discountCode"
                          type="text"
                          value={discountCode}
                          onChange={async (e) => {
                            const code = e.target.value.trim().toUpperCase();
                            setDiscountCode(code);
                            setDiscountCodeError('');
                            setDiscountCodeValid(false);
                            setDiscount('0');
                            if (code.length < 6) return;
                            // Validate code against Supabase
                            const { data, error } = await supabase
                              .from('discount_codes')
                              .select('code, value, used')
                              .eq('code', code)
                              .single();
                            if (error || !data) {
                              setDiscountCodeError('Invalid code');
                              return;
                            }
                            if (data.used) {
                              setDiscountCodeError('Code already used');
                              return;
                            }
                            setDiscountCodeValid(true);
                            setDiscount(data.value.toString());
                          }}
                        />
                        {discountCodeError && (
                          <div className="text-red-600 text-sm">{t('discount_error', { error: discountCodeError })}</div>
                        )}
                        {discountCodeValid && (
                          <div className="text-green-600 text-sm">{t('discount_applied')}</div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="payment">{t('payment_method')}</Label>
                        <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="cash">{t('pay_cash')}</SelectItem>
                            <SelectItem value="card">{t('pay_card')}</SelectItem>
                            <SelectItem value="mobile">{t('pay_mobile')}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1 pt-2">
                        <div className="flex justify-between text-sm">
                          <span>{t('subtotal')}</span>
                          <span>${calculateSubtotal().toFixed(2)}</span>
                        </div>
                        {discountCodeValid && parseFloat(discount) > 0 && (
                          <div className="flex justify-between text-sm text-accent">
                            <span>{t('discount')}</span>
                            <span>-${parseFloat(discount).toFixed(2)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-lg font-bold pt-2 border-t">
                          <span>{t('total')}</span>
                          <span>${calculateTotal().toFixed(2)}</span>
                        </div>
                      </div>

                      <Button
                        className="w-full"
                        size="lg"
                        onClick={processSale}
                        disabled={processingPayment || cart.length === 0}
                      >
                        {processingPayment ? t('processing') : t('complete_sale')}
                      </Button>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
