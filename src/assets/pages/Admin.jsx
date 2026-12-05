import { useCallback, useEffect, useState } from 'react';
import { Container, Form, Modal, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FiRefreshCw, FiPlus, FiEdit2, FiX, FiImage, FiBox } from 'react-icons/fi';
import { useAuth } from '../context/authContextValue.js';
import { API_BASE_URL, apiRequest } from '../services/api.js';
import AdminSettings from './AdminSettings.jsx';

const tabs = ['Overview', 'Analytics', 'Products', 'Categories', 'Inventory', 'Orders', 'Customers', 'Settings'];
const transitions = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'RETURNED'],
  DELIVERED: ['RETURNED'],
  CANCELLED: [],
  RETURNED: [],
};
const emptyProduct = { name: '', slug: '', description: '', categoryId: '', audience: '', material: '', price: '', compareAtPrice: '', isActive: true };

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

export function AdminDashboard() {
  const { token, user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState('Overview');
  const [data, setData] = useState({ products: [], categories: [], orders: [], orderPagination: { page: 1, pages: 0, total: 0 }, customers: [], customerPagination: { page: 1, pages: 0, total: 0 }, inventoryProducts: [], inventoryPagination: { page: 1, pages: 0, total: 0 } });
  const [stats, setStats] = useState({ totalOrders: 0, todaysOrders: 0, pendingOrders: 0, deliveredOrders: 0, cancelledOrders: 0, totalRevenue: 0, pendingUpiVerification: 0, pendingCodCollection: 0 });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null);
  const [productForm, setProductForm] = useState(emptyProduct);
  const [categoryName, setCategoryName] = useState('');
  const [customerPage, setCustomerPage] = useState(1);
  const [customerFilters, setCustomerFilters] = useState({ search: '', dateFrom: '', dateTo: '', status: '' });
  const [customerDraft, setCustomerDraft] = useState(customerFilters);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [internalNote, setInternalNote] = useState('');
  const [orderPage, setOrderPage] = useState(1);
  const [orderFilters, setOrderFilters] = useState({ search: '', status: '' });
  const [orderDraft, setOrderDraft] = useState(orderFilters);
  const [paymentNote, setPaymentNote] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [inventoryStats, setInventoryStats] = useState({ totalProducts: 0, totalAvailableStock: 0, lowStockProducts: 0, outOfStockProducts: 0, totalStockValue: 0 });
  const [analytics, setAnalytics] = useState(null);
  const [analyticsRange, setAnalyticsRange] = useState({ dateFrom: '', dateTo: '', granularity: 'day' });
  const [analyticsDraft, setAnalyticsDraft] = useState({ dateFrom: '', dateTo: '', granularity: 'day' });
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState('');
  const [exporting, setExporting] = useState('');
  const [inventoryPage, setInventoryPage] = useState(1);
  const [inventoryFilters, setInventoryFilters] = useState({ search: '', status: '' });
  const [inventoryDraft, setInventoryDraft] = useState(inventoryFilters);
  const [variantForm, setVariantForm] = useState({ productId: '', sizeSystem: 'UK', sizeValue: '', colorName: '', colorHex: '#222222', stockQuantity: '0', reorderLevel: '2', sku: '' });
  const [stockDrafts, setStockDrafts] = useState({});
  const [movementProduct, setMovementProduct] = useState(null);
  const [movements, setMovements] = useState([]);
  const [imageProduct, setImageProduct] = useState(null);
  const [productImages, setProductImages] = useState([]);
  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [imageFile, setImageFile] = useState(null);

  const reload = useCallback(async () => {
    if (!token || user?.role !== 'ADMIN') return;
    setLoading(true);
    setError('');
    try {
      const customerQuery = new URLSearchParams({ page: String(customerPage), limit: '25' });
      Object.entries(customerFilters).forEach(([key, value]) => { if (value) customerQuery.set(key, value); });
      const orderQuery = new URLSearchParams({ page: String(orderPage), limit: '100' });
      Object.entries(orderFilters).forEach(([key, value]) => { if (value) orderQuery.set(key, value); });
      const inventoryQuery = new URLSearchParams({ page: String(inventoryPage), limit: '100' });
      Object.entries(inventoryFilters).forEach(([key, value]) => { if (value) inventoryQuery.set(key, value); });
      const [health, productsResult, categoriesResult, ordersResult, customersResult, statsResult, inventoryResult, inventorySummary] = await Promise.all([
        apiRequest('/admin/health', { token }),
        apiRequest('/products/admin/list?limit=100', { token }),
        apiRequest('/categories'),
        apiRequest(`/admin/orders?${orderQuery.toString()}`, { token }),
        apiRequest(`/admin/customers?${customerQuery.toString()}`, { token }),
        apiRequest('/admin/dashboard-stats', { token }),
        apiRequest(`/admin/inventory?${inventoryQuery.toString()}`, { token }),
        apiRequest('/admin/inventory/stats', { token }),
      ]);
      if (!health || !productsResult || !categoriesResult || !ordersResult || !customersResult || !statsResult || !inventoryResult || !inventorySummary) throw new Error('The admin data response was incomplete.');
      setData({
        products: productsResult.products || [],
        categories: categoriesResult.categories || [],
        orders: ordersResult.orders || [],
        orderPagination: ordersResult.pagination || { page: 1, pages: 0, total: 0 },
        customers: customersResult.customers || [],
        customerPagination: customersResult.pagination || { page: 1, pages: 0, total: 0 },
        inventoryProducts: inventoryResult.products || [],
        inventoryPagination: inventoryResult.pagination || { page: 1, pages: 0, total: 0 },
      });
      setStats(statsResult.stats);
      setInventoryStats(inventorySummary.stats);
    } catch (requestError) {
      setError(requestError.status === 403
        ? 'This account does not have administrator access.'
        : requestError.message || 'Could not load store data.');
    } finally {
      setLoading(false);
    }
  }, [token, user?.role, customerPage, customerFilters, orderPage, orderFilters, inventoryPage, inventoryFilters]);

  useEffect(() => {
    if (!authLoading && user?.role === 'ADMIN') reload();
  }, [authLoading, user?.role, reload]);

  const loadAnalytics = useCallback(async (range = analyticsRange) => {
    if (!token || user?.role !== 'ADMIN') return;
    setAnalyticsLoading(true);
    setAnalyticsError('');
    try {
      const query = new URLSearchParams();
      Object.entries(range).forEach(([key, value]) => { if (value) query.set(key, value); });
      const result = await apiRequest(`/admin/analytics?${query.toString()}`, { token });
      setAnalytics(result);
    } catch (requestError) {
      setAnalyticsError(requestError.message || 'Could not load sales analytics.');
    } finally {
      setAnalyticsLoading(false);
    }
  }, [token, user?.role, analyticsRange]);

  const downloadReport = async (report) => {
    setExporting(report);
    setAnalyticsError('');
    try {
      const query = new URLSearchParams();
      if (analytics?.range) {
        query.set('dateFrom', analytics.range.dateFrom);
        query.set('dateTo', analytics.range.dateTo);
      }
      const response = await fetch(`${API_BASE_URL}/admin/analytics/export/${report}.csv${query.size ? `?${query}` : ''}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.message || 'Could not export report.');
      }
      const objectUrl = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `${report}-report.csv`;
      link.click();
      URL.revokeObjectURL(objectUrl);
    } catch (requestError) {
      setAnalyticsError(requestError.message || 'Could not export report.');
    } finally {
      setExporting('');
    }
  };

  const resetProductForm = () => {
    setEditing(null);
    setProductForm(emptyProduct);
  };

  const startEdit = (product) => {
    setEditing(product.id);
    setProductForm({
      name: product.name || '', slug: product.slug || '', description: product.description || '',
      categoryId: product.category?.id || '', audience: product.audience || '', material: product.material || '',
      price: String(product.price ?? ''), compareAtPrice: product.compareAtPrice == null ? '' : String(product.compareAtPrice),
      isActive: Boolean(product.isActive),
    });
    setTab('Products');
  };

  const saveProduct = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    const body = {
      name: productForm.name.trim(),
      description: productForm.description.trim() || null,
      categoryId: productForm.categoryId || null,
      audience: productForm.audience.trim() || null,
      material: productForm.material.trim() || null,
      price: productForm.price,
      compareAtPrice: productForm.compareAtPrice === '' ? null : productForm.compareAtPrice,
      isActive: productForm.isActive,
    };
    if (productForm.slug.trim()) body.slug = productForm.slug.trim();
    try {
      await apiRequest(editing ? `/products/${editing}` : '/products', {
        method: editing ? 'PUT' : 'POST', token, body: JSON.stringify(body),
      });
      resetProductForm();
      setNotice(editing ? 'Product updated.' : 'Product created.');
      await reload();
    } catch (requestError) {
      const details = requestError.details ? Object.values(requestError.details).join(' ') : '';
      setError(details || requestError.message || 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  const deactivateProduct = async (product) => {
    if (!window.confirm(`Deactivate “${product.name}”? It will be hidden from the shop.`)) return;
    setSaving(true);
    setError('');
    try {
      await apiRequest(`/products/${product.id}`, { method: 'DELETE', token });
      setNotice('Product deactivated.');
      await reload();
    } catch (requestError) {
      setError(requestError.message || 'Could not deactivate product.');
    } finally {
      setSaving(false);
    }
  };

  const createCategory = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await apiRequest('/categories', { method: 'POST', token, body: JSON.stringify({ name: categoryName.trim() }) });
      setCategoryName('');
      setNotice('Category created.');
      await reload();
    } catch (requestError) {
      setError(requestError.message || 'Could not create category.');
    } finally {
      setSaving(false);
    }
  };

  const deactivateCategory = async (category) => {
    if (!window.confirm(`Deactivate “${category.name}”? Products assigned to it will be hidden from the shop.`)) return;
    setSaving(true);
    setError('');
    try {
      await apiRequest(`/categories/${category.id}`, { method: 'DELETE', token });
      setNotice('Category deactivated.');
      await reload();
    } catch (requestError) {
      setError(requestError.message || 'Could not deactivate category.');
    } finally {
      setSaving(false);
    }
  };

  const updateOrder = async (order, status) => {
    setSaving(true);
    setError('');
    try {
      await apiRequest(`/admin/orders/${order.id}/status`, {
        method: 'PUT', token, body: JSON.stringify({ status }),
      });
      setNotice(`Order ${order.orderNumber} updated to ${status}.`);
      await reload();
      if (selectedOrder?.id === order.id) await openOrder(order.id);
    } catch (requestError) {
      setError(requestError.message || 'Could not update order.');
    } finally {
      setSaving(false);
    }
  };

  const updatePayment = async (order, action) => {
    setSaving(true);
    setError('');
    try {
      await apiRequest(`/admin/orders/${order.id}/payment`, {
        method: 'PUT', token,
        body: JSON.stringify({
          action,
          note: paymentNote,
          ...(action === 'REJECT_UPI' && rejectionReason.trim() ? { rejectionReason: rejectionReason.trim() } : {}),
        }),
      });
      setNotice(action === 'MARK_COD_PAID' ? 'COD collection marked as paid.' : action === 'VERIFY_UPI' ? 'UPI payment verified.' : 'UPI payment rejected.');
      await reload();
      await openOrder(order.id);
    } catch (requestError) {
      setError(requestError.message || 'Could not update payment status.');
    } finally {
      setSaving(false);
    }
  };

  const openCustomer = async (customerId) => {
    try {
      const result = await apiRequest(`/admin/customers/${customerId}`, { token });
      setSelectedCustomer(result.customer);
    } catch (requestError) {
      setError(requestError.message || 'Could not load customer profile.');
    }
  };

  const setCustomerActive = async (customer) => {
    setSaving(true);
    setError('');
    try {
      await apiRequest(`/admin/customers/${customer.id}/status`, {
        method: 'PUT', token, body: JSON.stringify({ isActive: customer.accountStatus !== 'ACTIVE' }),
      });
      setNotice(`Customer account ${customer.accountStatus === 'ACTIVE' ? 'deactivated' : 'activated'}.`);
      await reload();
      if (selectedCustomer?.id === customer.id) await openCustomer(customer.id);
    } catch (requestError) {
      setError(requestError.message || 'Could not update customer account.');
    } finally {
      setSaving(false);
    }
  };

  const openOrder = async (orderId) => {
    try {
      const result = await apiRequest(`/admin/orders/${orderId}`, { token });
      setSelectedOrder(result.order);
      setInternalNote(result.order.internalNote || '');
      setPaymentNote(result.order.payments?.[0]?.verificationNote || '');
      setRejectionReason(result.order.payments?.[0]?.rejectionReason || '');
    } catch (requestError) {
      setError(requestError.message || 'Could not load order details.');
    }
  };

  const saveVariant = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiRequest('/admin/inventory/variants', { method: 'POST', token, body: JSON.stringify(variantForm) });
      setNotice('Size, colour, and inventory variant saved.');
      setVariantForm({ ...variantForm, sizeValue: '', colorName: '', sku: '', stockQuantity: '0' });
      await reload();
    } catch (requestError) { setError(requestError.message || 'Could not create this inventory variant.'); }
    finally { setSaving(false); }
  };

  const saveStock = async (variant, action = null) => {
    const draft = stockDrafts[variant.id] || {};
    const body = action === 'MARK_UNAVAILABLE' ? { action } : {};
    if (!action) {
      if (draft.adjustment !== undefined && draft.adjustment !== '') body.adjustment = draft.adjustment;
      if (draft.reorderLevel !== undefined && draft.reorderLevel !== '') body.reorderLevel = draft.reorderLevel;
      if (!Object.keys(body).length) { setError('Enter a stock adjustment or minimum stock threshold.'); return; }
    }
    setSaving(true);
    setError('');
    try {
      await apiRequest(`/admin/inventory/${variant.id}`, { method: 'PUT', token, body: JSON.stringify(body) });
      setNotice(action ? `${variant.sizeSystem} ${variant.sizeValue} ${variant.colorName} marked unavailable.` : 'Stock quantity and minimum threshold updated.');
      setStockDrafts((current) => ({ ...current, [variant.id]: {} }));
      await reload();
    } catch (requestError) { setError(requestError.message || 'Could not update stock.'); }
    finally { setSaving(false); }
  };

  const openMovements = async (product) => {
    try {
      const result = await apiRequest(`/admin/inventory/movements?productId=${product.id}&limit=100`, { token });
      setMovementProduct(product);
      setMovements(result.movements || []);
    } catch (requestError) { setError(requestError.message || 'Could not load stock history.'); }
  };

  const openImages = async (product) => {
    try {
      const result = await apiRequest(`/products/${product.id}/images`, { token });
      setImageProduct(product);
      setProductImages(result.images || []);
      setImageUrl(''); setImageAlt(''); setImageFile(null);
    } catch (requestError) { setError(requestError.message || 'Could not load product images.'); }
  };

  const addImageUrl = async (event) => {
    event.preventDefault();
    if (!imageProduct) return;
    setSaving(true); setError('');
    try {
      const result = await apiRequest(`/products/${imageProduct.id}/images`, { method: 'POST', token, body: JSON.stringify({ url: imageUrl, altText: imageAlt, isPrimary: productImages.length === 0 }) });
      setProductImages(result.images || []); setImageUrl(''); setImageAlt('');
      setNotice('Product image URL added.'); await reload();
    } catch (requestError) { setError(requestError.message || 'Could not add the image URL.'); }
    finally { setSaving(false); }
  };

  const uploadImage = async (event) => {
    event.preventDefault();
    if (!imageProduct || !imageFile) return;
    setSaving(true); setError('');
    try {
      const dataBase64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = () => reject(new Error('Could not read selected image.'));
        reader.readAsDataURL(imageFile);
      });
      const colorId = event.currentTarget.elements.colorId?.value || null;
      const result = await apiRequest(`/products/${imageProduct.id}/images/upload`, {
        method: 'POST', token,
        body: JSON.stringify({ fileName: imageFile.name, mimeType: imageFile.type, dataBase64, altText: imageAlt, colorId, isPrimary: productImages.length === 0 }),
      });
      setProductImages(result.images || []); setImageFile(null); setImageAlt('');
      setNotice('Product image uploaded.'); await reload();
    } catch (requestError) { setError(requestError.message || 'Could not upload the image.'); }
    finally { setSaving(false); }
  };

  const removeImage = async (image) => {
    if (!imageProduct) return;
    setSaving(true); setError('');
    try {
      const result = await apiRequest(`/products/${imageProduct.id}/images/${image.id}`, { method: 'DELETE', token });
      setProductImages(result.images || []); setNotice('Product image removed.'); await reload();
    } catch (requestError) { setError(requestError.message || 'Could not remove product image.'); }
    finally { setSaving(false); }
  };

  const setPrimaryImage = async (image) => {
    if (!imageProduct) return;
    setSaving(true); setError('');
    try {
      const result = await apiRequest(`/products/${imageProduct.id}/images/${image.id}`, {
        method: 'PUT', token,
        body: JSON.stringify({ colorId: image.colorId, altText: image.altText, sortOrder: image.sortOrder, isPrimary: true }),
      });
      setProductImages(result.images || []); setNotice('Primary product image updated.'); await reload();
    } catch (requestError) { setError(requestError.message || 'Could not update the primary image.'); }
    finally { setSaving(false); }
  };

  const saveInternalNote = async () => {
    if (!selectedOrder) return;
    setSaving(true);
    setError('');
    try {
      const result = await apiRequest(`/admin/orders/${selectedOrder.id}/note`, {
        method: 'PUT', token, body: JSON.stringify({ internalNote }),
      });
      setSelectedOrder(result.order);
      setNotice('Internal order note saved.');
    } catch (requestError) {
      setError(requestError.message || 'Could not save order note.');
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loading && !data.products.length && !data.categories.length && !data.orders.length) {
    return <Container className="py-5" role="status">Loading admin panel…</Container>;
  }

  if (!token || !user) {
    return <Container className="py-5 text-center"><h1 className="h3">Admin sign-in required</h1><p className="text-muted">Sign in with an administrator account to manage the store.</p><Link className="btn btn-brand" to="/login">Sign in</Link></Container>;
  }

  if (user.role !== 'ADMIN') {
    return <Container className="py-5 text-center"><h1 className="h3">Administrator access required</h1><p className="text-muted">This account does not have permission to manage the store.</p><Link className="btn btn-outline-dark" to="/">Return to shop</Link></Container>;
  }

  return (
    <Container className="py-4 py-lg-5 account-page admin-page">
      <div className="d-flex justify-content-between align-items-start gap-3 mb-4">
        <div><span className="eyebrow">TIKE FOOTWEAR</span><h1 className="fw-bold mb-1">Admin panel</h1><p className="text-muted mb-0">Manage products, categories, and customer orders.</p></div>
        <button type="button" className="btn btn-outline-dark" onClick={reload} disabled={loading || saving}><FiRefreshCw /> Refresh</button>
      </div>
      <nav className="admin-tabs d-flex flex-wrap gap-2 mb-4" aria-label="Admin sections">
        {tabs.map((name) => <button key={name} type="button" className={`btn ${tab === name ? 'btn-brand' : 'btn-outline-dark'}`} onClick={() => { setTab(name); if (name === 'Analytics') loadAnalytics(); }}>{name}</button>)}
      </nav>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}

      {tab === 'Overview' && <>
        <div className="row g-3 mb-4">
          {[
            ['Total orders', stats.totalOrders], ['Today\'s orders', stats.todaysOrders],
            ['Pending orders', stats.pendingOrders], ['Delivered orders', stats.deliveredOrders],
            ['Cancelled orders', stats.cancelledOrders], ['Total revenue', money(stats.totalRevenue)],
            ['UPI verification pending', stats.pendingUpiVerification], ['COD collection pending', stats.pendingCodCollection],
            ['Active products', data.products.length], ['Categories', data.categories.length],
            ['Total available stock', inventoryStats.totalAvailableStock], ['Low stock products', inventoryStats.lowStockProducts],
            ['Out of stock products', inventoryStats.outOfStockProducts], ['Stock value', money(inventoryStats.totalStockValue)],
          ].map(([label, value]) => <div className="col-6 col-lg-3" key={label}><section className="account-panel h-100"><span className="small text-muted">{label}</span><div className="fs-3 fw-bold">{value}</div></section></div>)}
        </div>
        <section className="account-panel"><h2 className="h5 fw-bold">Recent orders</h2>{data.orders.slice(0, 5).length ? <OrderTable orders={data.orders.slice(0, 5)} saving={saving} onStatus={updateOrder} onOpen={openOrder} onCustomer={openCustomer} /> : <p className="text-muted mb-0">No orders yet.</p>}</section>
      </>}

      {tab === 'Analytics' && <div className="d-grid gap-4">
        <section className="account-panel">
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-3"><div><h2 className="h5 fw-bold mb-1">Sales analytics</h2><p className="small text-muted mb-0">Captured payment records count as revenue. Pending and rejected payments are excluded.</p></div><button type="button" className="btn btn-outline-dark" onClick={loadAnalytics} disabled={analyticsLoading}>{analyticsLoading ? 'Refreshing…' : 'Refresh analytics'}</button></div>
          <Form className="row g-2 align-items-end" onSubmit={(event) => { event.preventDefault(); const range = { ...analyticsDraft }; setAnalyticsRange(range); loadAnalytics(range); }}>
            <div className="col-6 col-lg-3"><Form.Label>From</Form.Label><Form.Control type="date" value={analyticsDraft.dateFrom} onChange={(event) => setAnalyticsDraft({ ...analyticsDraft, dateFrom: event.target.value })} /></div>
            <div className="col-6 col-lg-3"><Form.Label>To</Form.Label><Form.Control type="date" value={analyticsDraft.dateTo} onChange={(event) => setAnalyticsDraft({ ...analyticsDraft, dateTo: event.target.value })} /></div>
            <div className="col-6 col-lg-2"><Form.Label>Chart interval</Form.Label><Form.Select value={analyticsDraft.granularity} onChange={(event) => setAnalyticsDraft({ ...analyticsDraft, granularity: event.target.value })}><option value="day">Daily</option><option value="week">Weekly</option><option value="month">Monthly</option></Form.Select></div>
            <div className="col-6 col-lg-4 d-flex flex-wrap gap-2"><button className="btn btn-brand flex-grow-1" type="submit" disabled={analyticsLoading}>Apply dates</button><button className="btn btn-outline-secondary" type="button" onClick={() => { const defaults = { dateFrom: '', dateTo: '', granularity: 'day' }; setAnalyticsDraft(defaults); setAnalyticsRange(defaults); loadAnalytics(defaults); }}>Last 30 days</button></div>
          </Form>
          {analytics?.range && <p className="small text-muted mt-2 mb-0">Showing {analytics.range.dateFrom} to {analytics.range.dateTo}.</p>}
        </section>
        {analyticsError && <div className="alert alert-danger mb-0" role="alert">{analyticsError}</div>}
        {analyticsLoading && !analytics && <div className="account-panel text-muted">Loading sales reports…</div>}
        {analytics && <>
          <section className="row g-3">
            {[
              ['Total revenue', money(analytics.summary.totalRevenue)], ["Today's revenue", money(analytics.summary.todaysRevenue)],
              ['This week', money(analytics.summary.thisWeekRevenue)], ['This month', money(analytics.summary.thisMonthRevenue)],
              ['Total orders', analytics.summary.totalOrders], ['Average order value', money(analytics.summary.averageOrderValue)],
              ['Customers', analytics.summary.totalCustomers], ['Pending payments', analytics.summary.pendingPayments],
            ].map(([label, value]) => <div className="col-6 col-md-4 col-xl-3" key={label}><section className="account-panel h-100"><span className="small text-muted">{label}</span><div className="fs-4 fw-bold text-break">{value}</div></section></div>)}
          </section>
          <section className="account-panel"><div className="d-flex flex-wrap justify-content-between gap-2"><div><h2 className="h5 fw-bold">Revenue and order trend</h2><p className="small text-muted">Revenue includes captured UPI, COD, and gateway payments only.</p></div><div className="small text-muted">Bars: captured revenue · line: orders</div></div><SalesTrendChart points={analytics.trend} />{!analytics.trend.some((point) => Number(point.revenue) > 0 || Number(point.orders) > 0) && <p className="text-muted mb-0">No paid sales or orders in this date range.</p>}<details className="mt-3"><summary className="small fw-semibold">View chart data</summary><div className="table-responsive mt-2"><Table size="sm" className="mb-0"><thead><tr><th>Period</th><th>Captured revenue</th><th>Orders</th></tr></thead><tbody>{analytics.trend.map((point) => <tr key={point.date}><td>{point.date}</td><td>{money(point.revenue)}</td><td>{point.orders}</td></tr>)}</tbody></Table></div></details></section>
          <div className="row g-4">
            <div className="col-xl-7"><section className="account-panel h-100"><h2 className="h5 fw-bold">Product performance</h2><p className="small text-muted">Units count items in non-cancelled orders; product revenue includes captured payments only.</p><div className="table-responsive"><Table size="sm" hover className="align-middle"><thead><tr><th>Product</th><th>Orders</th><th>Units</th><th>Captured product revenue</th></tr></thead><tbody>{analytics.products.bestSelling.map((product) => <tr key={product.productId || product.name}><td>{product.name}</td><td>{product.orders}</td><td>{product.quantity}</td><td>{money(product.revenue)}</td></tr>)}</tbody></Table></div>{!analytics.products.bestSelling.length && <p className="text-muted">No product sales in this date range.</p>}<h3 className="h6 fw-bold mt-3">Least selling products</h3><div className="d-flex flex-wrap gap-2">{analytics.products.leastSelling.map((product) => <span className="badge text-bg-light border" key={product.productId || product.name}>{product.name}: {product.quantity} units</span>)}</div></section></div>
            <div className="col-xl-5"><section className="account-panel h-100"><h2 className="h5 fw-bold">Order status</h2><div className="row g-2">{Object.entries(analytics.orderStatus).map(([status, count]) => <div className="col-6" key={status}><div className="border rounded p-2 d-flex justify-content-between gap-2"><span>{status}</span><strong>{count}</strong></div></div>)}</div></section></div>
          </div>
          <div className="row g-4">
            <div className="col-lg-6"><section className="account-panel h-100"><h2 className="h5 fw-bold">Popular sizes</h2><AnalyticsRankList rows={analytics.products.sizes} empty="No size sales in this date range." /></section></div>
            <div className="col-lg-6"><section className="account-panel h-100"><h2 className="h5 fw-bold">Popular colours</h2><AnalyticsRankList rows={analytics.products.colours} empty="No colour sales in this date range." /></section></div>
          </div>
          <div className="row g-4">
            <div className="col-lg-5"><section className="account-panel h-100"><h2 className="h5 fw-bold">Customer analytics</h2><div className="row g-2 mb-3"><div className="col-4"><div className="border rounded p-2"><span className="small text-muted">Registered</span><div className="fw-bold">{analytics.customers.total}</div></div></div><div className="col-4"><div className="border rounded p-2"><span className="small text-muted">New in range</span><div className="fw-bold">{analytics.customers.new}</div></div></div><div className="col-4"><div className="border rounded p-2"><span className="small text-muted">Returning</span><div className="fw-bold">{analytics.customers.returning}</div></div></div></div><h3 className="h6 fw-bold">Top customers by captured spend</h3><div className="table-responsive"><Table size="sm" className="align-middle"><thead><tr><th>Customer</th><th>Orders</th><th>Spend</th></tr></thead><tbody>{analytics.customers.topSpenders.map((customer) => <tr key={customer.customerId}><td>{customer.name}<div className="small text-muted">{customer.email}</div></td><td>{customer.orders}</td><td>{money(customer.spending)}</td></tr>)}</tbody></Table></div>{!analytics.customers.topSpenders.length && <p className="text-muted mb-0">No customer orders in this date range.</p>}</section></div>
            <div className="col-lg-7"><section className="account-panel h-100"><h2 className="h5 fw-bold">Payment reports</h2><div className="row g-3">{['UPI', 'COD'].map((method) => { const payment = analytics.payments[method]; return <div className="col-md-6" key={method}><div className="border rounded p-3 h-100"><h3 className="h6 fw-bold">{method === 'COD' ? 'Cash on Delivery' : method}</h3><div className="small text-muted">Payment records: {payment.attempts}</div><div>Captured: <strong>{money(payment.capturedAmount)}</strong></div>{method === 'UPI' ? <><div>Verified: {payment.verified}</div><div>Pending verification: {payment.pendingVerification}</div><div>Rejected: {payment.rejected}</div></> : <><div>Pending collection: {payment.pendingCollection}</div><div>Collected: {payment.collected}</div></>}</div></div>; })}</div></section></div>
          </div>
          <section className="account-panel"><div className="d-flex flex-wrap justify-content-between align-items-center gap-3"><div><h2 className="h5 fw-bold mb-1">Export reports</h2><p className="small text-muted mb-0">Sales and order exports use the selected date range. Inventory is a current snapshot with stock movement totals for that range.</p></div><div className="d-flex flex-wrap gap-2">{['sales', 'orders', 'inventory'].map((report) => <button key={report} type="button" className="btn btn-outline-dark text-capitalize" disabled={Boolean(exporting)} onClick={() => downloadReport(report)}>{exporting === report ? 'Preparing…' : `Download ${report} CSV`}</button>)}</div></div></section>
        </>}
      </div>}

      {tab === 'Settings' && <AdminSettings />}

      {tab === 'Products' && <div className="row g-4">
        <div className="col-lg-5"><section className="account-panel">
          <div className="d-flex justify-content-between align-items-center mb-3"><h2 className="h5 fw-bold mb-0">{editing ? 'Edit product' : 'Add product'}</h2>{editing && <button className="btn btn-sm btn-outline-secondary" type="button" onClick={resetProductForm}><FiX /> Cancel</button>}</div>
          <Form onSubmit={saveProduct} className="d-grid gap-3">
            <Form.Group><Form.Label>Name</Form.Label><Form.Control required maxLength={180} value={productForm.name} onChange={(event) => setProductForm({ ...productForm, name: event.target.value })} /></Form.Group>
            <Form.Group><Form.Label>Slug <span className="text-muted">(leave blank to generate)</span></Form.Label><Form.Control maxLength={200} value={productForm.slug} onChange={(event) => setProductForm({ ...productForm, slug: event.target.value })} /></Form.Group>
            <Form.Group><Form.Label>Description</Form.Label><Form.Control as="textarea" rows={3} value={productForm.description} onChange={(event) => setProductForm({ ...productForm, description: event.target.value })} /></Form.Group>
            <Form.Group><Form.Label>Category</Form.Label><Form.Select value={productForm.categoryId} onChange={(event) => setProductForm({ ...productForm, categoryId: event.target.value })}><option value="">Uncategorised</option>{data.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</Form.Select></Form.Group>
            <div className="row g-3"><div className="col-6"><Form.Group><Form.Label>Price (₹)</Form.Label><Form.Control required type="number" min="0" step="0.01" value={productForm.price} onChange={(event) => setProductForm({ ...productForm, price: event.target.value })} /></Form.Group></div><div className="col-6"><Form.Group><Form.Label>Compare at (₹)</Form.Label><Form.Control type="number" min="0" step="0.01" value={productForm.compareAtPrice} onChange={(event) => setProductForm({ ...productForm, compareAtPrice: event.target.value })} /></Form.Group></div></div>
            <div className="row g-3"><div className="col-6"><Form.Group><Form.Label>Audience</Form.Label><Form.Control maxLength={24} value={productForm.audience} onChange={(event) => setProductForm({ ...productForm, audience: event.target.value })} /></Form.Group></div><div className="col-6"><Form.Group><Form.Label>Material</Form.Label><Form.Control maxLength={120} value={productForm.material} onChange={(event) => setProductForm({ ...productForm, material: event.target.value })} /></Form.Group></div></div>
            <Form.Check type="checkbox" label="Product is active" checked={productForm.isActive} onChange={(event) => setProductForm({ ...productForm, isActive: event.target.checked })} />
            <button className="btn btn-brand" type="submit" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : <><FiPlus /> Create product</>}</button>
            <p className="small text-muted mb-0">This form manages product details. Photos, sizes, colours, and inventory are managed separately.</p>
          </Form>
        </section></div>
        <div className="col-lg-7"><section className="account-panel"><h2 className="h5 fw-bold mb-3">Products ({data.products.length})</h2><div className="table-responsive"><Table hover className="align-middle mb-0"><thead><tr><th>Product</th><th>Price</th><th>Stock</th><th>Actions</th></tr></thead><tbody>{data.products.map((product) => <tr key={product.id}><td><strong>{product.name}</strong><div className="small text-muted">{product.category?.name || 'Uncategorised'} · {product.isActive ? 'Active' : 'Inactive'}</div></td><td>{money(product.price)}{product.compareAtPrice && <div className="small text-muted">Compare at {money(product.compareAtPrice)}</div>}</td><td>{product.availableStock ?? 0}</td><td className="text-nowrap"><button className="btn btn-sm btn-outline-dark me-2" type="button" onClick={() => startEdit(product)} aria-label={`Edit ${product.name}`}><FiEdit2 /></button><button className="btn btn-sm btn-outline-primary me-2" type="button" onClick={() => openImages(product)} aria-label={`Manage images for ${product.name}`}><FiImage /></button><button className="btn btn-sm btn-outline-danger" type="button" disabled={saving || !product.isActive} onClick={() => deactivateProduct(product)}>Deactivate</button></td></tr>)}</tbody></Table></div>{!data.products.length && <p className="text-muted mb-0">No active products found.</p>}</section></div>
      </div>}

      {tab === 'Categories' && <div className="row g-4">
        <div className="col-lg-4"><section className="account-panel"><h2 className="h5 fw-bold">Add category</h2><Form onSubmit={createCategory}><Form.Group className="mb-3"><Form.Label>Category name</Form.Label><Form.Control required maxLength={120} value={categoryName} onChange={(event) => setCategoryName(event.target.value)} /></Form.Group><button className="btn btn-brand" type="submit" disabled={saving}>{saving ? 'Saving…' : <><FiPlus /> Create category</>}</button></Form></section></div>
        <div className="col-lg-8"><section className="account-panel"><h2 className="h5 fw-bold mb-3">Categories</h2><div className="table-responsive"><Table hover className="align-middle"><thead><tr><th>Name</th><th>Products</th><th /></tr></thead><tbody>{data.categories.map((category) => <tr key={category.id}><td>{category.name}<div className="small text-muted">{category.slug}</div></td><td>{category.productCount ?? 0}</td><td className="text-end"><button className="btn btn-sm btn-outline-danger" disabled={saving} type="button" onClick={() => deactivateCategory(category)}>Deactivate</button></td></tr>)}</tbody></Table></div>{!data.categories.length && <p className="text-muted mb-0">No active categories found.</p>}</section></div>
      </div>}

      {tab === 'Inventory' && <div className="d-grid gap-4">
        <section className="account-panel"><h2 className="h5 fw-bold mb-3">Inventory dashboard</h2><div className="row g-3">{[
          ['Total products', inventoryStats.totalProducts], ['Available stock', inventoryStats.totalAvailableStock],
          ['Low stock products', inventoryStats.lowStockProducts], ['Out of stock products', inventoryStats.outOfStockProducts],
          ['Stock value at current price', money(inventoryStats.totalStockValue)],
        ].map(([label, value]) => <div className="col-6 col-xl" key={label}><div className="border rounded p-3 h-100"><span className="small text-muted">{label}</span><div className="fs-4 fw-bold">{value}</div></div></div>)}</div></section>

        <section className="account-panel"><div className="d-flex justify-content-between align-items-center gap-2 mb-3"><div><h2 className="h5 fw-bold mb-1">Add size and colour variant</h2><p className="small text-muted mb-0">Creates a product size, colour and stock row; existing size and colour records are reused.</p></div><FiBox size={22} /></div>
          <Form className="row g-2 align-items-end" onSubmit={saveVariant}>
            <div className="col-12 col-lg-3"><Form.Label>Product</Form.Label><Form.Select required value={variantForm.productId} onChange={(event) => setVariantForm({ ...variantForm, productId: event.target.value })}><option value="">Choose product</option>{data.inventoryProducts.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</Form.Select></div>
            <div className="col-4 col-lg-1"><Form.Label>System</Form.Label><Form.Select value={variantForm.sizeSystem} onChange={(event) => setVariantForm({ ...variantForm, sizeSystem: event.target.value })}><option>UK</option><option>US</option><option>EU</option></Form.Select></div>
            <div className="col-4 col-lg-1"><Form.Label>Size</Form.Label><Form.Control required type="number" min="1" max="99.9" step="0.1" value={variantForm.sizeValue} onChange={(event) => setVariantForm({ ...variantForm, sizeValue: event.target.value })} /></div>
            <div className="col-8 col-lg-2"><Form.Label>Colour</Form.Label><Form.Control required maxLength={60} value={variantForm.colorName} onChange={(event) => setVariantForm({ ...variantForm, colorName: event.target.value })} /></div>
            <div className="col-4 col-lg-1"><Form.Label>Colour swatch</Form.Label><Form.Control type="color" value={variantForm.colorHex} onChange={(event) => setVariantForm({ ...variantForm, colorHex: event.target.value })} /></div>
            <div className="col-4 col-lg-1"><Form.Label>Opening stock</Form.Label><Form.Control type="number" min="0" step="1" value={variantForm.stockQuantity} onChange={(event) => setVariantForm({ ...variantForm, stockQuantity: event.target.value })} /></div>
            <div className="col-4 col-lg-1"><Form.Label>Low threshold</Form.Label><Form.Control type="number" min="0" step="1" value={variantForm.reorderLevel} onChange={(event) => setVariantForm({ ...variantForm, reorderLevel: event.target.value })} /></div>
            <div className="col-8 col-lg-1"><Form.Label>SKU (optional)</Form.Label><Form.Control maxLength={80} value={variantForm.sku} onChange={(event) => setVariantForm({ ...variantForm, sku: event.target.value })} /></div>
            <div className="col-12 col-lg-1"><button className="btn btn-brand w-100" type="submit" disabled={saving}><FiPlus /> Add</button></div>
          </Form>
        </section>

        <section className="account-panel"><div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3"><div><h2 className="h5 fw-bold mb-1">Stock reports</h2><span className="small text-muted">{data.inventoryPagination.total} products</span></div></div>
          <Form className="row g-2 mb-3" onSubmit={(event) => { event.preventDefault(); setInventoryPage(1); setInventoryFilters({ ...inventoryDraft }); }}>
            <div className="col-12 col-md-6"><Form.Control aria-label="Search inventory" placeholder="Product name, slug, or SKU" value={inventoryDraft.search} onChange={(event) => setInventoryDraft({ ...inventoryDraft, search: event.target.value })} /></div>
            <div className="col-7 col-md-3"><Form.Select aria-label="Inventory report" value={inventoryDraft.status} onChange={(event) => setInventoryDraft({ ...inventoryDraft, status: event.target.value })}><option value="">Current stock report</option><option value="LOW">Low stock report</option><option value="OUT">Out of stock report</option><option value="IN_STOCK">In stock</option></Form.Select></div>
            <div className="col-5 col-md-3 d-flex gap-2"><button className="btn btn-brand flex-grow-1" type="submit">Filter</button><button className="btn btn-outline-secondary" type="button" onClick={() => { const blank = { search: '', status: '' }; setInventoryDraft(blank); setInventoryFilters(blank); setInventoryPage(1); }}>Clear</button></div>
          </Form>
          <div className="table-responsive"><Table hover className="align-middle"><thead><tr><th>Product</th><th>Available stock</th><th>Low variants</th><th>Out of stock variants</th><th>Stock value</th><th>Reports</th></tr></thead><tbody>{data.inventoryProducts.map((product) => <tr key={product.id}><td><strong>{product.name}</strong><div className="small text-muted">{product.isActive ? 'Active' : 'Inactive'} · {product.variantCount} size/colour combinations</div></td><td>{product.availableStock}</td><td>{product.lowVariantCount}</td><td>{product.outVariantCount}</td><td>{money(product.stockValue)}</td><td><button type="button" className="btn btn-sm btn-outline-dark" onClick={() => openMovements(product)}>Stock history</button></td><td colSpan="6" className="border-top-0 pt-0"><details><summary className="small fw-semibold">Manage sizes, colours and stock</summary><div className="table-responsive mt-2"><Table size="sm" className="align-middle"><thead><tr><th>Size</th><th>Colour</th><th>SKU</th><th>On hand</th><th>Reserved</th><th>Available</th><th>Low threshold</th><th>Adjustment</th><th>Actions</th></tr></thead><tbody>{product.variants.map((variant) => {
            const draft = stockDrafts[variant.id] || {};
            const available = Number(variant.availableStock);
            const threshold = Number(variant.reorderLevel);
            const statusLabel = available <= 0 ? 'Out of stock' : threshold > 0 && available <= threshold ? 'Low stock' : 'In stock';
            return <tr key={variant.id}><td>{variant.sizeSystem} {variant.sizeValue}</td><td><span className="d-inline-block rounded-circle border me-2" style={{ width: 12, height: 12, backgroundColor: variant.colorHex || '#fff' }} />{variant.colorName}<div className="small text-muted">{statusLabel}</div></td><td className="small">{variant.sku}</td><td>{variant.stockQuantity}</td><td>{variant.reservedQuantity}</td><td>{variant.availableStock}</td><td><Form.Control size="sm" aria-label={`Minimum stock for ${variant.sku}`} type="number" min="0" step="1" value={draft.reorderLevel ?? variant.reorderLevel} onChange={(event) => setStockDrafts((current) => ({ ...current, [variant.id]: { ...current[variant.id], reorderLevel: event.target.value } }))} /></td><td><Form.Control size="sm" aria-label={`Stock adjustment for ${variant.sku}`} type="number" step="1" placeholder="+ / −" value={draft.adjustment ?? ''} onChange={(event) => setStockDrafts((current) => ({ ...current, [variant.id]: { ...current[variant.id], adjustment: event.target.value } }))} /></td><td className="text-nowrap"><button type="button" className="btn btn-sm btn-brand me-1" disabled={saving} onClick={() => saveStock(variant)}>Save</button><button type="button" className="btn btn-sm btn-outline-danger" disabled={saving || available <= 0} onClick={() => saveStock(variant, 'MARK_UNAVAILABLE')}>Unavailable</button></td></tr>;
          })}{!product.variants.length && <tr><td colSpan="9" className="text-muted">No sizes or colours have been added yet.</td></tr>}</tbody></Table></div></details></td></tr>)}</tbody></Table></div>
          {!data.inventoryProducts.length && <p className="text-muted mb-0">No products match this report.</p>}
          {data.inventoryPagination.pages > 1 && <div className="d-flex justify-content-between align-items-center mt-3"><span className="small text-muted">Page {data.inventoryPagination.page} of {data.inventoryPagination.pages}</span><div className="btn-group"><button type="button" className="btn btn-outline-dark" disabled={inventoryPage <= 1 || loading} onClick={() => setInventoryPage((page) => page - 1)}>Previous</button><button type="button" className="btn btn-outline-dark" disabled={inventoryPage >= data.inventoryPagination.pages || loading} onClick={() => setInventoryPage((page) => page + 1)}>Next</button></div></div>}
        </section>
      </div>}

      {tab === 'Orders' && <section className="account-panel">
        <div className="d-flex justify-content-between align-items-center mb-3"><h2 className="h5 fw-bold mb-0">Orders ({data.orderPagination.total})</h2></div>
        <Form className="row g-2 mb-3" onSubmit={(event) => { event.preventDefault(); setOrderPage(1); setOrderFilters({ ...orderDraft }); }}>
          <div className="col-12 col-md-6"><Form.Control aria-label="Search orders" placeholder="Order ID, customer name, email, or phone" value={orderDraft.search} onChange={(event) => setOrderDraft({ ...orderDraft, search: event.target.value })} /></div>
          <div className="col-7 col-md-3"><Form.Select aria-label="Filter order status" value={orderDraft.status} onChange={(event) => setOrderDraft({ ...orderDraft, status: event.target.value })}><option value="">All order statuses</option>{['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED'].map((status) => <option key={status} value={status}>{status}</option>)}</Form.Select></div>
          <div className="col-5 col-md-3 d-flex gap-2"><button className="btn btn-brand flex-grow-1" type="submit">Search</button><button className="btn btn-outline-secondary" type="button" onClick={() => { const blank = { search: '', status: '' }; setOrderDraft(blank); setOrderFilters(blank); setOrderPage(1); }}>Clear</button></div>
        </Form>
        {data.orders.length ? <OrderTable orders={data.orders} saving={saving} onStatus={updateOrder} onOpen={openOrder} onCustomer={openCustomer} /> : <p className="text-muted mb-0">No orders match these filters.</p>}
        {data.orderPagination.pages > 1 && <div className="d-flex justify-content-between align-items-center mt-3"><span className="small text-muted">Page {data.orderPagination.page} of {data.orderPagination.pages}</span><div className="btn-group"><button type="button" className="btn btn-outline-dark" disabled={orderPage <= 1 || loading} onClick={() => setOrderPage((page) => page - 1)}>Previous</button><button type="button" className="btn btn-outline-dark" disabled={orderPage >= data.orderPagination.pages || loading} onClick={() => setOrderPage((page) => page + 1)}>Next</button></div></div>}
      </section>}

      {tab === 'Customers' && <section className="account-panel">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3"><div><h2 className="h5 fw-bold mb-1">Customers</h2><span className="small text-muted">{data.customerPagination.total} registered accounts</span></div></div>
        <Form className="row g-2 mb-3" onSubmit={(event) => { event.preventDefault(); setCustomerPage(1); setCustomerFilters({ ...customerDraft }); }}>
          <div className="col-12 col-md-4"><Form.Control aria-label="Search customers" placeholder="Name, email, or phone" value={customerDraft.search} onChange={(event) => setCustomerDraft({ ...customerDraft, search: event.target.value })} /></div>
          <div className="col-6 col-md-2"><Form.Control type="date" aria-label="Registered from" value={customerDraft.dateFrom} onChange={(event) => setCustomerDraft({ ...customerDraft, dateFrom: event.target.value })} /></div>
          <div className="col-6 col-md-2"><Form.Control type="date" aria-label="Registered to" value={customerDraft.dateTo} onChange={(event) => setCustomerDraft({ ...customerDraft, dateTo: event.target.value })} /></div>
          <div className="col-7 col-md-2"><Form.Select aria-label="Account status" value={customerDraft.status} onChange={(event) => setCustomerDraft({ ...customerDraft, status: event.target.value })}><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="DISABLED">Deactivated</option><option value="DELETED">Deleted</option></Form.Select></div>
          <div className="col-5 col-md-2 d-flex gap-2"><button className="btn btn-brand flex-grow-1" type="submit">Search</button><button className="btn btn-outline-secondary" type="button" onClick={() => { const blank = { search: '', dateFrom: '', dateTo: '', status: '' }; setCustomerDraft(blank); setCustomerFilters(blank); setCustomerPage(1); }}>Clear</button></div>
        </Form>
        <div className="table-responsive"><Table hover className="align-middle"><thead><tr><th>Customer</th><th>Phone</th><th>Registered</th><th>Orders</th><th>Total spent</th><th>Status</th><th>Actions</th></tr></thead><tbody>{data.customers.map((customer) => <tr key={customer.id}><td><button className="btn btn-link p-0 fw-semibold text-start" type="button" onClick={() => openCustomer(customer.id)}>{customer.fullName}</button><div className="small text-muted">{customer.email}</div></td><td>{customer.phone || '—'}</td><td>{new Date(customer.registeredAt).toLocaleDateString('en-IN')}</td><td>{customer.totalOrders}</td><td>{money(customer.totalPurchaseAmount)}</td><td><span className={`badge ${customer.accountStatus === 'ACTIVE' ? 'text-bg-success' : 'text-bg-secondary'}`}>{customer.accountStatus}</span></td><td className="text-nowrap"><button className="btn btn-sm btn-outline-dark me-2" type="button" onClick={() => openCustomer(customer.id)}>Profile</button>{customer.accountStatus !== 'DELETED' && <button className="btn btn-sm btn-outline-secondary" type="button" disabled={saving} onClick={() => setCustomerActive(customer)}>{customer.accountStatus === 'ACTIVE' ? 'Deactivate' : 'Activate'}</button>}</td></tr>)}</tbody></Table></div>
        {!data.customers.length && <p className="text-muted mb-0">No customers match these filters.</p>}
        {data.customerPagination.pages > 1 && <div className="d-flex justify-content-between align-items-center"><span className="small text-muted">Page {data.customerPagination.page} of {data.customerPagination.pages}</span><div className="btn-group"><button type="button" className="btn btn-outline-dark" disabled={customerPage <= 1 || loading} onClick={() => setCustomerPage((page) => page - 1)}>Previous</button><button type="button" className="btn btn-outline-dark" disabled={customerPage >= data.customerPagination.pages || loading} onClick={() => setCustomerPage((page) => page + 1)}>Next</button></div></div>}
      </section>}

      <Modal show={Boolean(selectedCustomer)} onHide={() => setSelectedCustomer(null)} size="xl" scrollable>
        <Modal.Header closeButton><Modal.Title>Customer profile</Modal.Title></Modal.Header>
        <Modal.Body>{selectedCustomer && <>
          <div className="row g-3 mb-4"><div className="col-md-6"><h3 className="h5">{selectedCustomer.fullName}</h3><div>{selectedCustomer.email}</div><div>{selectedCustomer.phone || 'No phone number'}</div><div className="small text-muted">Registered {new Date(selectedCustomer.registeredAt).toLocaleString('en-IN')}</div></div><div className="col-md-6">Status: <strong>{selectedCustomer.accountStatus}</strong><div>{selectedCustomer.totalOrders} orders · {money(selectedCustomer.totalPurchaseAmount)} spent</div><button className="btn btn-sm btn-outline-secondary mt-2" type="button" disabled={saving} onClick={() => setCustomerActive(selectedCustomer)}>{selectedCustomer.accountStatus === 'ACTIVE' ? 'Deactivate account' : 'Activate account'}</button></div></div>
          <h3 className="h6 fw-bold">Delivery addresses</h3>{selectedCustomer.addresses?.length ? selectedCustomer.addresses.map((address) => <div className="border rounded p-3 mb-2" key={address.id}><strong>{address.recipientName}</strong>{address.isDefault && <span className="badge text-bg-light ms-2">Default</span>}<div>{address.phone}</div><div>{[address.addressLine1, address.addressLine2, address.locality, address.city, address.state, address.postalCode, address.countryCode].filter(Boolean).join(', ')}</div></div>) : <p className="text-muted">No saved delivery addresses.</p>}
          <h3 className="h6 fw-bold mt-4">Order history</h3>{selectedCustomer.orders?.length ? selectedCustomer.orders.map((order) => <div className="border rounded p-3 mb-2 d-flex flex-wrap justify-content-between align-items-center gap-2" key={order.id}><div><strong>{order.orderNumber}</strong><div className="small text-muted">{new Date(order.createdAt).toLocaleString('en-IN')} · {order.orderStatus} · {order.paymentMethod} ({order.paymentStatus})</div><div>{order.items?.map((item) => `${item.productName} · ${item.sizeValue} · ${item.colorName || item.color || '—'} ×${item.quantity}`).join(', ')}</div></div><div className="text-end">{money(order.totalAmount)}<div><button className="btn btn-sm btn-outline-dark mt-1" type="button" onClick={() => openOrder(order.id)}>Order details</button></div></div></div>) : <p className="text-muted">No orders placed.</p>}
        </>}</Modal.Body>
      </Modal>
      <Modal show={Boolean(selectedOrder)} onHide={() => setSelectedOrder(null)} size="lg" scrollable>
        <Modal.Header closeButton><Modal.Title>Order {selectedOrder?.orderNumber}</Modal.Title></Modal.Header>
        <Modal.Body>{selectedOrder && <>
          <p><button type="button" className="btn btn-link p-0" onClick={() => { setSelectedOrder(null); if (selectedOrder.customer?.id) openCustomer(selectedOrder.customer.id); }}>{selectedOrder.customer?.name} · {selectedOrder.customer?.email} · {selectedOrder.customer?.phone}</button></p>
          <div className="row g-2 mb-3"><div className="col-sm-6"><strong>Order placed:</strong> {new Date(selectedOrder.createdAt).toLocaleString('en-IN')}</div><div className="col-sm-6"><strong>Expected delivery:</strong> {selectedOrder.expectedDeliveryAt ? new Date(selectedOrder.expectedDeliveryAt).toLocaleDateString('en-IN') : 'Not set'}</div><div className="col-sm-6"><strong>Order status:</strong> {selectedOrder.orderStatus}</div><div className="col-sm-6"><strong>Payment status:</strong> {selectedOrder.paymentStatus}</div></div>
          {transitions[selectedOrder.orderStatus]?.length > 0 && <div className="d-flex align-items-center gap-2 mb-3"><span className="small fw-semibold">Update order status</span><Form.Select className="w-auto" size="sm" defaultValue="" disabled={saving} aria-label="Update selected order status" onChange={(event) => { if (event.target.value) updateOrder(selectedOrder, event.target.value); }}><option value="">Choose status</option>{transitions[selectedOrder.orderStatus].map((status) => <option key={status} value={status}>{status}</option>)}</Form.Select></div>}
          <h3 className="h6 fw-bold">Items</h3><div className="table-responsive"><Table size="sm"><thead><tr><th>Product</th><th>Size</th><th>Colour</th><th>Qty</th><th>Price</th></tr></thead><tbody>{selectedOrder.items?.map((item) => <tr key={item.id}><td>{item.productName}</td><td>{item.sizeSystem} {item.sizeValue}</td><td>{item.colorName || item.color || '—'}</td><td>{item.quantity}</td><td>{money(item.unitPrice ?? item.price)}</td></tr>)}</tbody></Table></div>
          <h3 className="h6 fw-bold">Delivery address</h3><p>{[selectedOrder.shippingAddress?.recipientName, selectedOrder.shippingAddress?.phone, selectedOrder.shippingAddress?.addressLine1, selectedOrder.shippingAddress?.addressLine2, selectedOrder.shippingAddress?.locality, selectedOrder.shippingAddress?.city, selectedOrder.shippingAddress?.state, selectedOrder.shippingAddress?.postalCode, selectedOrder.shippingAddress?.countryCode].filter(Boolean).join(', ') || 'Address unavailable'}</p>
          <h3 className="h6 fw-bold">Payment and collection</h3>{selectedOrder.payments?.map((payment) => <div className="border rounded p-3 mb-3" key={payment.id}><div className="d-flex flex-wrap justify-content-between gap-2"><div><strong>{payment.paymentMethod === 'COD' ? 'Cash on Delivery' : payment.paymentMethod}</strong><div>Amount: {money(payment.amount)} · Status: {payment.paymentStatus}</div><div className="small text-muted">{payment.paymentMethod === 'COD' ? (payment.paymentStatus === 'PENDING' ? 'Amount to collect from customer.' : 'COD collection completed.') : `Verification: ${payment.verificationStatus}`}</div></div><div className="small text-muted">{payment.createdAt ? new Date(payment.createdAt).toLocaleString('en-IN') : ''}</div></div>
            {payment.customerPaymentReference && <div className="mt-2"><strong>UPI transaction reference:</strong> {payment.customerPaymentReference}</div>}
            {payment.reviewedAt && <div className="small text-muted mt-1">Reviewed {new Date(payment.reviewedAt).toLocaleString('en-IN')}{payment.reviewerName ? ` by ${payment.reviewerName}` : ''}</div>}
            {payment.rejectionReason && <div className="alert alert-warning py-2 mt-2 mb-0"><strong>Rejection reason:</strong> {payment.rejectionReason}</div>}
            {payment.verificationNote && <div className="small mt-2"><strong>Admin payment note:</strong> {payment.verificationNote}</div>}
            {(payment.paymentMethod === 'UPI' && payment.verificationStatus === 'PENDING' && payment.paymentStatus === 'PENDING') && <div className="mt-3"><Form.Group className="mb-2"><Form.Label>Payment verification note (admin only)</Form.Label><Form.Control as="textarea" rows={2} maxLength={1000} value={paymentNote} onChange={(event) => setPaymentNote(event.target.value)} /></Form.Group><Form.Group className="mb-2"><Form.Label>Rejection reason (optional)</Form.Label><Form.Control maxLength={500} value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} /></Form.Group><div className="d-flex flex-wrap gap-2"><button className="btn btn-success" type="button" disabled={saving} onClick={() => updatePayment(selectedOrder, 'VERIFY_UPI')}>Verify UPI payment</button><button className="btn btn-outline-danger" type="button" disabled={saving} onClick={() => updatePayment(selectedOrder, 'REJECT_UPI')}>Reject payment</button></div></div>}
            {payment.paymentMethod === 'COD' && payment.paymentStatus === 'PENDING' && <div className="mt-3"><Form.Group className="mb-2"><Form.Label>Collection note (optional, admin only)</Form.Label><Form.Control as="textarea" rows={2} maxLength={1000} value={paymentNote} onChange={(event) => setPaymentNote(event.target.value)} /></Form.Group><button className="btn btn-success" type="button" disabled={saving} onClick={() => updatePayment(selectedOrder, 'MARK_COD_PAID')}>Mark COD collected / paid</button></div>}
          </div>)}
          <h3 className="h6 fw-bold">Order status history</h3>{selectedOrder.statusHistory?.length ? <ol className="ps-3">{selectedOrder.statusHistory.map((entry) => <li className="mb-2" key={entry.id}><strong>{entry.previousStatus || 'Order placed'}{entry.previousStatus ? ` → ${entry.newStatus}` : ''}</strong><div className="small text-muted">{new Date(entry.changedAt).toLocaleString('en-IN')}{entry.changedBy ? ` · ${entry.changedBy}` : ''}{entry.note ? ` · ${entry.note}` : ''}</div></li>)}</ol> : <p className="text-muted">No status history recorded.</p>}
          <Form.Group><Form.Label>Internal note (admin only)</Form.Label><Form.Control as="textarea" rows={3} maxLength={1000} value={internalNote} onChange={(event) => setInternalNote(event.target.value)} /></Form.Group><button className="btn btn-outline-dark mt-2" type="button" disabled={saving} onClick={saveInternalNote}>Save note</button>
        </>}</Modal.Body>
      </Modal>
      <Modal show={Boolean(movementProduct)} onHide={() => setMovementProduct(null)} size="xl" scrollable>
        <Modal.Header closeButton><Modal.Title>Stock history · {movementProduct?.name}</Modal.Title></Modal.Header>
        <Modal.Body><div className="table-responsive"><Table hover className="align-middle"><thead><tr><th>Date</th><th>Variant</th><th>Movement</th><th>Change</th><th>Stock after</th><th>Reference</th><th>Updated by</th><th>Note</th></tr></thead><tbody>{movements.map((movement) => <tr key={movement.id}><td>{new Date(movement.createdAt).toLocaleString('en-IN')}</td><td>{movement.sizeSystemSnapshot} {movement.sizeValueSnapshot} · {movement.colorNameSnapshot}<div className="small text-muted">{movement.skuSnapshot}</div></td><td>{movement.movementType}</td><td>{Number(movement.quantityChange) > 0 ? '+' : ''}{movement.quantityChange}</td><td>{movement.quantityAfter}</td><td>{movement.referenceType ? `${movement.referenceType}${movement.referenceId ? ` #${movement.referenceId}` : ''}` : '—'}</td><td>{movement.changedBy || 'System'}</td><td>{movement.note || '—'}</td></tr>)}</tbody></Table></div>{!movements.length && <p className="text-muted mb-0">No stock movements for this product yet.</p>}</Modal.Body>
      </Modal>
      <Modal show={Boolean(imageProduct)} onHide={() => setImageProduct(null)} size="lg" scrollable>
        <Modal.Header closeButton><Modal.Title>Product images · {imageProduct?.name}</Modal.Title></Modal.Header>
        <Modal.Body>
          <div className="row g-3 mb-4">{productImages.map((image) => <div className="col-6 col-md-4" key={image.id}><div className="border rounded p-2 h-100"><img src={image.url} alt={image.altText || imageProduct?.name || ''} className="img-fluid rounded mb-2" style={{ width: '100%', height: 150, objectFit: 'cover' }} /><div className="small text-truncate" title={image.url}>{image.colorName || 'All colours'}{image.isPrimary ? ' · Primary' : ''}</div><div className="d-flex flex-wrap gap-1 mt-2">{!image.isPrimary && <button type="button" className="btn btn-sm btn-outline-dark" disabled={saving} onClick={() => setPrimaryImage(image)}>Set primary</button>}<button type="button" className="btn btn-sm btn-outline-danger" disabled={saving} onClick={() => removeImage(image)}>Remove</button></div></div></div>)}</div>
          {!productImages.length && <p className="text-muted">No product images saved yet.</p>}
          <Form onSubmit={addImageUrl} className="border rounded p-3 mb-3"><h3 className="h6 fw-bold">Add image URL</h3><div className="row g-2"><div className="col-md-7"><Form.Control required type="url" placeholder="https://…" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} /></div><div className="col-md-5"><Form.Control maxLength={255} placeholder="Alt text" value={imageAlt} onChange={(event) => setImageAlt(event.target.value)} /></div></div><button className="btn btn-outline-dark btn-sm mt-2" type="submit" disabled={saving}>Add URL</button></Form>
          <Form onSubmit={uploadImage} className="border rounded p-3"><h3 className="h6 fw-bold">Upload image</h3><div className="row g-2"><div className="col-md-7"><Form.Control required type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setImageFile(event.target.files?.[0] || null)} /></div><div className="col-md-5"><Form.Control maxLength={255} placeholder="Alt text" value={imageAlt} onChange={(event) => setImageAlt(event.target.value)} /></div><div className="col-12"><Form.Select name="colorId" aria-label="Associate image with colour"><option value="">All colours</option>{[...new Map((imageProduct?.colors || []).map((color) => [color.id, color])).values()].map((color) => <option key={color.id} value={color.id}>{color.name}</option>)}</Form.Select></div></div><p className="small text-muted mt-2 mb-2">JPEG, PNG, or WebP up to 5 MB.</p><button className="btn btn-brand btn-sm" type="submit" disabled={saving || !imageFile}>Upload image</button></Form>
        </Modal.Body>
      </Modal>
    </Container>
  );
}

function OrderTable({ orders, saving, onStatus, onOpen, onCustomer }) {
  return <div className="table-responsive"><Table hover className="align-middle mb-0"><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment / collection</th><th>Status</th><th>Update</th></tr></thead><tbody>{orders.map((order) => {
    const nextStatuses = transitions[order.orderStatus] || [];
    return <tr key={order.id}>
      <td><button className="btn btn-link p-0 fw-semibold" type="button" onClick={() => onOpen?.(order.id)}>{order.orderNumber}</button><div className="small text-muted">Ordered {new Date(order.createdAt).toLocaleDateString('en-IN')}</div><div className="small text-muted">Expected {order.expectedDeliveryAt ? new Date(order.expectedDeliveryAt).toLocaleDateString('en-IN') : '—'}</div></td>
      <td>{order.customer?.id ? <button className="btn btn-link p-0 text-start" type="button" onClick={() => onCustomer?.(order.customer.id)}>{order.customer.name || '—'}</button> : order.customer?.name || '—'}<div className="small text-muted">{order.customer?.phone || order.customer?.email}</div></td>
      <td>{money(order.totalAmount)}</td>
      <td><strong>{order.paymentMethod === 'COD' ? 'Cash on Delivery' : order.paymentMethod}</strong><div className="small text-muted">{order.paymentStatus}{order.paymentMethod === 'COD' && order.paymentStatus === 'PENDING' ? ` · Collect ${money(order.totalAmount)}` : ''}</div></td>
      <td>{order.orderStatus}</td>
      <td>{nextStatuses.length ? <Form.Select size="sm" defaultValue="" disabled={saving} aria-label={`Update order ${order.orderNumber}`} onChange={(event) => { if (event.target.value) onStatus(order, event.target.value); }}><option value="">Choose…</option>{nextStatuses.map((status) => <option key={status} value={status}>{status}</option>)}</Form.Select> : '—'}</td>
    </tr>;
  })}</tbody></Table></div>;
}

function AnalyticsRankList({ rows, empty }) {
  if (!rows?.length) return <p className="text-muted mb-0">{empty}</p>;
  return <ol className="list-group list-group-numbered list-group-flush">{rows.map((row) => <li className="list-group-item d-flex justify-content-between gap-3 px-0" key={row.name}><span>{row.name}</span><strong>{row.quantity} sold</strong></li>)}</ol>;
}

function SalesTrendChart({ points }) {
  if (!points?.length) return null;
  const width = 760;
  const height = 230;
  const padding = { top: 15, right: 24, bottom: 34, left: 16 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const maxRevenue = Math.max(1, ...points.map((point) => Number(point.revenue)));
  const maxOrders = Math.max(1, ...points.map((point) => Number(point.orders)));
  const step = chartWidth / points.length;
  const barWidth = Math.max(3, Math.min(28, step * 0.58));
  const orderLine = points.map((point, index) => {
    const x = padding.left + (index + 0.5) * step;
    const y = padding.top + chartHeight - (Number(point.orders) / maxOrders) * chartHeight;
    return `${x},${y}`;
  }).join(' ');
  const labelDate = (value) => {
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.valueOf()) ? value : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  };

  return <div className="w-100" role="img" aria-label="Captured revenue columns and order trend line">
    <svg className="analytics-chart" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      {[0, 1, 2, 3].map((line) => { const y = padding.top + (chartHeight * line) / 3; return <line key={line} x1={padding.left} x2={width - padding.right} y1={y} y2={y} stroke="#eee5de" strokeWidth="1" />; })}
      {points.map((point, index) => {
        const x = padding.left + (index + 0.5) * step - barWidth / 2;
        const barHeight = (Number(point.revenue) / maxRevenue) * chartHeight;
        return <rect key={`bar-${point.date}`} x={x} y={padding.top + chartHeight - barHeight} width={barWidth} height={barHeight} rx="3" fill="#d76a21"><title>{`${point.date}: ${money(point.revenue)} captured`}</title></rect>;
      })}
      {points.length > 1 && <polyline points={orderLine} fill="none" stroke="#2b211b" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
      {points.map((point, index) => <circle key={`order-${point.date}`} cx={padding.left + (index + 0.5) * step} cy={padding.top + chartHeight - (Number(point.orders) / maxOrders) * chartHeight} r="3.5" fill="#2b211b"><title>{`${point.date}: ${point.orders} orders`}</title></circle>)}
      {points.length <= 12 && points.map((point, index) => <text key={`label-${point.date}`} x={padding.left + (index + 0.5) * step} y={height - 10} textAnchor="middle" fontSize="10" fill="#65584f">{labelDate(point.date)}</text>)}
      {points.length > 12 && <><text x={padding.left} y={height - 10} fontSize="10" fill="#65584f">{labelDate(points[0].date)}</text><text x={width - padding.right} y={height - 10} textAnchor="end" fontSize="10" fill="#65584f">{labelDate(points.at(-1).date)}</text></>}
    </svg>
    <div className="small text-muted mt-1">Orders per interval: {points.reduce((sum, point) => sum + Number(point.orders), 0)} · Captured sales: {money(points.reduce((sum, point) => sum + Number(point.revenue), 0))}</div>
  </div>;
}
