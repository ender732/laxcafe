# Café Manager Setup Guide

Welcome to your Coffee Shop Management System! This guide will help you set up your application with Supabase backend.

## 🎯 Quick Overview

Your app has three role-based dashboards:
- **Admin Dashboard**: Full inventory management (CRUD operations)
- **Staff Dashboard**: Read-only inventory viewing with alerts
- **Viewer Dashboard**: POS system for processing sales (no login required)

## 📋 Prerequisites

1. A Supabase account (free tier works great)
2. Node.js installed on your machine

## 🚀 Setup Steps

### 1. Create Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a new project
2. Wait for your database to be provisioned (2-3 minutes)
3. Note your project URL and anon key from Settings > API

### 2. Configure Environment Variables

Create a `.env` file in your project root:

```env
VITE_SUPABASE_URL=your_project_url_here
VITE_SUPABASE_ANON_KEY=your_anon_key_here
```

### 3. Run Database Migrations

1. Open your Supabase project dashboard
2. Go to SQL Editor
3. Open the `supabase-setup.sql` file from your project
4. Copy and paste the entire contents into the SQL Editor
5. Click "Run" to execute all migrations

This will:
- Set up all database tables with proper relationships
- Enable Row Level Security (RLS)
- Create security policies for role-based access
- Add sample data to get you started
- Configure automatic profile creation on user signup

### 4. Configure Authentication

1. In Supabase, go to Authentication > URL Configuration
2. Set **Site URL** to your app URL (e.g., `https://your-app.lovable.app`)
3. Add **Redirect URLs**:
   - Your development URL: `http://localhost:8080`
   - Your production URL: `https://your-app.lovable.app`
   - Email confirmation: `https://your-app.lovable.app/email-confirmation`

4. (Optional) For testing, disable email confirmation:
   - Go to Authentication > Providers > Email
   - Toggle off "Confirm email"

### 5. Create Your First Admin User

1. Sign up through your app's `/auth` page
2. Go to Supabase SQL Editor
3. Run this command (replace with your email):

```sql
update public.profiles 
set role = 'admin' 
where email = 'your-email@example.com';
```

4. Log out and log back in to see the Admin Dashboard

### 6. Create Staff and Viewer Accounts

**For Staff:**
```sql
update public.profiles 
set role = 'staff' 
where email = 'staff-email@example.com';
```

**Note:** Viewers don't need accounts - they can access `/viewer-dashboard` directly!

## 🎨 Features Overview

### Admin Dashboard (`/admin-dashboard`)
- ✅ Full CRUD operations on inventory
- ✅ Track inventory value
- ✅ Low stock alerts
- ✅ Category management
- ✅ Supplier tracking

### Staff Dashboard (`/staff-dashboard`)
- ✅ View-only inventory access
- ✅ Real-time stock levels
- ✅ Low stock alerts
- ✅ Search and filter functionality
- ✅ No editing capabilities

### Viewer Dashboard (`/viewer-dashboard`)
- ✅ No login required
- ✅ Full POS functionality
- ✅ Add items to cart
- ✅ Apply discounts
- ✅ Multiple payment methods
- ✅ Automatic inventory updates on sale

## 🔐 Security Features

- ✅ Row Level Security (RLS) on all tables
- ✅ Role-based access control
- ✅ Security definer functions for safe role checking
- ✅ Input validation with Zod schemas
- ✅ Protected routes with authentication checks
- ✅ No sensitive data logged to console

## 📊 Sample Data Included

The setup includes:
- 4 sample inventory items (coffee, milk, cups, sugar)
- 5 sample menu items (various coffee drinks and food)

You can delete or modify these through the Admin Dashboard.

## 🐛 Troubleshooting

### "Missing Supabase environment variables"
- Make sure your `.env` file exists and has both variables
- Restart your dev server after creating the `.env` file

### Can't log in / "Invalid credentials"
- Check that you've run the database migrations
- Verify your Supabase URL and anon key are correct
- Check Authentication > URL Configuration is set up

### User can't see their dashboard
- Make sure the profile trigger ran (check profiles table)
- Verify the user's role is set correctly in the profiles table
- Try logging out and back in

### Low stock items not showing
- Inventory items need a `threshold` value
- Items with `quantity <= threshold` will show as low stock

## 🎯 Next Steps

1. **Customize menu items**: Add your actual products
2. **Update inventory**: Add your real inventory items
3. **Set up email templates**: Customize authentication emails in Supabase
4. **Add more features**: Extend the system based on your needs

## 📚 Technology Stack

- **Frontend**: React + TypeScript + Vite
- **UI**: Tailwind CSS + shadcn/ui components
- **Backend**: Supabase (PostgreSQL)
- **Auth**: Supabase Auth
- **State**: React Query + Context API

## 🤝 Support

If you need help:
1. Check the Supabase SQL Editor for any migration errors
2. Verify all environment variables are set correctly
3. Make sure you're using the correct role for each dashboard

Happy managing! ☕
