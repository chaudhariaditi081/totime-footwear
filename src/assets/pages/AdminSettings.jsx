import { useEffect, useState } from 'react';
import { Form } from 'react-bootstrap';
import { useAuth } from '../context/authContextValue.js';
import { DEFAULT_STORE_SETTINGS, useStoreSettings } from '../context/storeSettings.js';
import { apiRequest } from '../services/api.js';

const policyFields = [
  ['privacyPolicy', 'Privacy Policy'], ['termsConditions', 'Terms and Conditions'],
  ['returnRefundPolicy', 'Return and Refund Policy'], ['shippingPolicy', 'Shipping Policy'],
];

export default function AdminSettings() {
  const { token } = useAuth();
  const { refreshSettings } = useStoreSettings();
  const [form, setForm] = useState(DEFAULT_STORE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let mounted = true;
    apiRequest('/admin/settings', { token }).then((result) => {
      if (mounted && result.settings) setForm({ ...DEFAULT_STORE_SETTINGS, ...result.settings });
    }).catch((requestError) => {
      if (mounted) setError(requestError.message || 'Could not load store settings.');
    }).finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [token]);

  const update = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };
  const updateSocial = (network, value) => setForm((current) => ({ ...current, socialLinks: { ...current.socialLinks, [network]: value } }));

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    const payload = {
      ...form,
      estimatedDeliveryDays: Number(form.estimatedDeliveryDays),
      deliveryCharge: form.deliveryCharge === '' ? 0 : form.deliveryCharge,
      freeDeliveryThreshold: form.freeDeliveryThreshold === '' ? null : form.freeDeliveryThreshold,
      businessAddress: form.businessAddress.trim() || null,
      contactPerson: form.contactPerson.trim() || null,
      contactPhone: form.contactPhone.trim() || null,
      supportEmail: form.supportEmail.trim() || null,
      whatsappPhone: form.whatsappPhone.trim() || null,
      businessLogoUrl: form.businessLogoUrl.trim() || null,
      announcement: form.announcement.trim() || null,
      storeDescription: form.storeDescription.trim() || null,
      footerInformation: form.footerInformation.trim() || null,
      upiId: form.upiId.trim() || null,
      paymentInstructions: form.paymentInstructions.trim() || null,
      privacyPolicy: form.privacyPolicy.trim() || null,
      termsConditions: form.termsConditions.trim() || null,
      returnRefundPolicy: form.returnRefundPolicy.trim() || null,
      shippingPolicy: form.shippingPolicy.trim() || null,
    };
    try {
      const result = await apiRequest('/admin/settings', { method: 'PUT', token, body: JSON.stringify(payload) });
      if (result.settings) setForm({ ...DEFAULT_STORE_SETTINGS, ...result.settings });
      await refreshSettings();
      setNotice('Store settings saved and published.');
    } catch (requestError) {
      setError(requestError.message || 'Could not save store settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <section className="account-panel">Loading store settings…</section>;

  return (
    <Form onSubmit={save} className="d-grid gap-4">
      {error && <div className="alert alert-danger mb-0" role="alert">{error}</div>}
      {notice && <div className="alert alert-success mb-0" role="status">{notice}</div>}
      <section className="account-panel">
        <h2 className="h5 fw-bold">Business information</h2>
        <p className="small text-muted">Only add an address if the business has confirmed it. The address currently saved is the one already displayed on the website.</p>
        <div className="row g-3">
          <Field label="Store name" name="storeName" value={form.storeName} onChange={update} required maxLength={160} />
          <Field label="Contact person" name="contactPerson" value={form.contactPerson || ''} onChange={update} maxLength={160} />
          <Field label="Contact phone" name="contactPhone" value={form.contactPhone || ''} onChange={update} type="tel" maxLength={32} />
          <Field label="Support email" name="supportEmail" value={form.supportEmail || ''} onChange={update} type="email" maxLength={254} />
          <div className="col-12"><Form.Label>Business address (optional)</Form.Label><Form.Control as="textarea" rows={2} name="businessAddress" value={form.businessAddress || ''} onChange={update} maxLength={2000} /></div>
        </div>
      </section>

      <section className="account-panel">
        <h2 className="h5 fw-bold">Website and contact display</h2>
        <div className="row g-3">
          <Field label="Website title" name="websiteTitle" value={form.websiteTitle} onChange={update} required maxLength={180} />
          <Field label="Website / business logo URL (HTTPS)" name="businessLogoUrl" value={form.businessLogoUrl || ''} onChange={update} type="url" maxLength={500} />
          <Field label="WhatsApp contact number" name="whatsappPhone" value={form.whatsappPhone || ''} onChange={update} type="tel" maxLength={32} />
          <Field label="UPI ID or GPay phone number" name="upiId" value={form.upiId || ''} onChange={update} maxLength={120} />
          <div className="col-12"><Form.Label>Homepage announcement</Form.Label><Form.Control name="announcement" value={form.announcement || ''} onChange={update} maxLength={255} placeholder="Leave blank to hide the announcement" /></div>
          <div className="col-12"><Form.Label>Store description</Form.Label><Form.Control as="textarea" rows={2} name="storeDescription" value={form.storeDescription || ''} onChange={update} maxLength={3000} /></div>
          <div className="col-12"><Form.Label>Footer information</Form.Label><Form.Control as="textarea" rows={2} name="footerInformation" value={form.footerInformation || ''} onChange={update} maxLength={3000} /></div>
          {form.businessLogoUrl && <div className="col-12"><img src={form.businessLogoUrl} alt="Current store logo preview" className="store-settings-logo-preview" /></div>}
          {Object.keys({ instagram: '', facebook: '', youtube: '', tiktok: '' }).map((network) => <Field key={network} label={`${network[0].toUpperCase()}${network.slice(1)} URL`} name={`social-${network}`} value={form.socialLinks?.[network] || ''} onChange={(event) => updateSocial(network, event.target.value)} type="url" maxLength={500} />)}
        </div>
      </section>

      <section className="account-panel">
        <h2 className="h5 fw-bold">Delivery and service</h2>
        <p className="small text-muted">The current delivery values are the amounts already used by checkout. Update them to owner-confirmed values.</p>
        <div className="row g-3 align-items-end">
          <Field label="Estimated delivery (days)" name="estimatedDeliveryDays" value={form.estimatedDeliveryDays} onChange={update} type="number" min="1" max="90" required />
          <Field label="Delivery charge (₹)" name="deliveryCharge" value={form.deliveryCharge ?? ''} onChange={update} type="number" min="0" step="0.01" required />
          <Field label="Free delivery threshold (₹)" name="freeDeliveryThreshold" value={form.freeDeliveryThreshold ?? ''} onChange={update} type="number" min="0" step="0.01" hint="Blank means no free-delivery threshold." />
          <div className="col-12"><Form.Check type="switch" name="serviceAvailable" label="Accept orders" checked={Boolean(form.serviceAvailable)} onChange={update} /></div>
        </div>
      </section>

      <section className="account-panel">
        <h2 className="h5 fw-bold">Payment options</h2>
        <p className="small text-muted">These controls do not mark payments as verified. Manual UPI orders remain pending until an administrator verifies them.</p>
        <div className="row g-3">
          <div className="col-md-6"><Form.Check type="switch" name="codEnabled" label="Enable Cash on Delivery" checked={Boolean(form.codEnabled)} onChange={update} /></div>
          <div className="col-md-6"><Form.Check type="switch" name="upiEnabled" label="Enable manual UPI" checked={Boolean(form.upiEnabled)} onChange={update} /></div>
          <div className="col-12"><Form.Label>Payment instructions shown at checkout</Form.Label><Form.Control as="textarea" rows={3} name="paymentInstructions" value={form.paymentInstructions || ''} onChange={update} maxLength={2000} /></div>
        </div>
      </section>

      <section className="account-panel">
        <h2 className="h5 fw-bold">Policies</h2>
        <p className="small text-muted">Policies display as plain text on the public policy pages. Leave a policy blank to keep the site's existing policy content.</p>
        <div className="d-grid gap-3">{policyFields.map(([name, label]) => <div key={name}><Form.Label>{label}</Form.Label><Form.Control as="textarea" rows={6} name={name} value={form[name] || ''} onChange={update} maxLength={30000} /></div>)}</div>
      </section>
      <button className="btn btn-brand btn-lg" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save and publish settings'}</button>
    </Form>
  );
}

function Field({ label, name, value, onChange, type = 'text', hint, ...props }) {
  return <div className="col-md-6"><Form.Label>{label}</Form.Label><Form.Control type={type} name={name} value={value} onChange={onChange} {...props} />{hint && <Form.Text className="text-muted">{hint}</Form.Text>}</div>;
}
