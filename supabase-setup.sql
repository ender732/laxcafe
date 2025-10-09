-- IMPORTANT: Run these SQL commands in your Supabase SQL Editor
-- in the exact order they appear

-- ============================================
-- 1. Create trigger function for new user profiles
-- ============================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    new.email,
    'viewer' -- default role for new users
  );
  return new;
end;
$$;

-- Create trigger to automatically create profile on signup
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================
-- 2. Enable Row Level Security (RLS) on all tables
-- ============================================

alter table public.profiles enable row level security;
alter table public.inventory enable row level security;
alter table public.menu_items enable row level security;
alter table public.menu_item_ingredients enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.discount_codes enable row level security;

-- ============================================
-- 3. RLS Policies for profiles table
-- ============================================

-- Users can view their own profile
create policy "Users can view own profile"
  on profiles for select
  using (auth.uid() = id);

-- Users can update their own profile
create policy "Users can update own profile"
  on profiles for update
  using (auth.uid() = id);

-- ============================================
-- 4. Create security definer function for role checking
-- ============================================

create or replace function public.get_user_role(user_id uuid)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = user_id;
$$;

-- ============================================
-- 5. RLS Policies for inventory table
-- ============================================

-- Admins can do everything with inventory
create policy "Admins full access to inventory"
  on inventory for all
  using (public.get_user_role(auth.uid()) = 'admin');

-- Staff can only read inventory
create policy "Staff can view inventory"
  on inventory for select
  using (public.get_user_role(auth.uid()) = 'staff');

-- ============================================
-- 6. RLS Policies for menu_items table
-- ============================================

-- Anyone can view active menu items (for viewers/POS)
create policy "Anyone can view active menu items"
  on menu_items for select
  using (is_active = true);

-- Admins can manage menu items
create policy "Admins can manage menu items"
  on menu_items for all
  using (public.get_user_role(auth.uid()) = 'admin');

-- ============================================
-- 7. RLS Policies for menu_item_ingredients table
-- ============================================

-- Admins can manage menu item ingredients
create policy "Admins can manage ingredients"
  on menu_item_ingredients for all
  using (public.get_user_role(auth.uid()) = 'admin');

-- Staff can view ingredients
create policy "Staff can view ingredients"
  on menu_item_ingredients for select
  using (public.get_user_role(auth.uid()) = 'staff');

-- ============================================
-- 8. RLS Policies for sales table
-- ============================================

-- Anyone can insert sales (for viewers/POS)
create policy "Anyone can create sales"
  on sales for insert
  with check (true);

-- Admins and staff can view all sales
create policy "Admins and staff can view sales"
  on sales for select
  using (
    public.get_user_role(auth.uid()) in ('admin', 'staff')
  );

-- Users can view their own sales
create policy "Users can view own sales"
  on sales for select
  using (user_id = auth.uid());

-- ============================================
-- 9. RLS Policies for sale_items table
-- ============================================

-- Anyone can insert sale items (for viewers/POS)
create policy "Anyone can create sale items"
  on sale_items for insert
  with check (true);

-- Admins and staff can view all sale items
create policy "Admins and staff can view sale items"
  on sale_items for select
  using (
    public.get_user_role(auth.uid()) in ('admin', 'staff')
  );

-- ============================================
-- 10. RLS Policies for discount_codes table
-- ============================================

-- Admins can manage discount codes
create policy "Admins can manage discount codes"
  on discount_codes for all
  using (public.get_user_role(auth.uid()) = 'admin');

-- Staff can view discount codes
create policy "Staff can view discount codes"
  on discount_codes for select
  using (public.get_user_role(auth.uid()) = 'staff');

-- ============================================
-- 11. Enable Realtime (optional, for live updates)
-- ============================================

alter table inventory replica identity full;
alter publication supabase_realtime add table inventory;

alter table sales replica identity full;
alter publication supabase_realtime add table sales;

-- ============================================
-- 12. Insert sample data (optional)
-- ============================================

-- Sample inventory items
insert into public.inventory (name, description, category, cost_per_unit, quantity, unit, threshold) values
  ('Arabica Coffee Beans', 'Premium arabica beans', 'coffee', 15.00, 50, 'kg', 10),
  ('Whole Milk', 'Fresh whole milk', 'dairy', 3.50, 30, 'l', 5),
  ('Espresso Cups', 'Small ceramic cups', 'supplies', 0.50, 200, 'pcs', 50),
  ('Sugar', 'White sugar packets', 'supplies', 0.10, 500, 'pcs', 100);

-- Sample menu items
insert into public.menu_items (name, description, category, price, is_active) values
  ('Espresso', 'Classic espresso shot', 'coffee', 3.50, true),
  ('Cappuccino', 'Espresso with steamed milk', 'coffee', 4.50, true),
  ('Latte', 'Smooth espresso with milk', 'coffee', 4.75, true),
  ('Americano', 'Espresso with hot water', 'coffee', 3.75, true),
  ('Croissant', 'Buttery French pastry', 'food', 3.25, true);

-- Sample discount codes
insert into public.discount_codes (code, value, expires_at, used, created_at, created_by) values
  ('SPRINGSALE', 10.00, '2023-06-01 00:00:00', false, now(), 1),
  ('SUMMERDEAL', 15.00, '2023-09-01 00:00:00', false, now(), 1),
  ('FALLFEST', 20.00, '2023-12-01 00:00:00', false, now(), 1);

-- ============================================
-- SETUP COMPLETE
-- ============================================
-- 
-- Next steps:
-- 1. Make sure to configure your Site URL and Redirect URLs in Supabase
--    Authentication > URL Configuration
-- 2. You may want to disable "Confirm email" for testing
--    Authentication > Email Auth > Confirm email
-- 3. Create your first admin user manually:
--    After signing up, run this SQL to make yourself admin:
--    
--    update public.profiles 
--    set role = 'admin' 
--    where email = 'your-email@example.com';
--
