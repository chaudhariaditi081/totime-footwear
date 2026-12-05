const { pool } = require('../config/database');
const { HttpError } = require('../utils/http-error');
const { getStoreSettings } = require('../services/store-settings.service');

const STRING_LIMITS = {
  storeName: 160, websiteTitle: 180, businessLogoUrl: 500, contactPerson: 160,
  contactPhone: 32, supportEmail: 254, whatsappPhone: 32, businessAddress: 2000,
  announcement: 255, storeDescription: 3000, footerInformation: 3000,
  upiId: 120, paymentInstructions: 2000, privacyPolicy: 30000,
  termsConditions: 30000, returnRefundPolicy: 30000, shippingPolicy: 30000,
};
const NULLABLE_STRINGS = new Set(Object.keys(STRING_LIMITS).filter((key) => key !== 'storeName' && key !== 'websiteTitle'));
const BOOLEAN_FIELDS = new Set(['serviceAvailable', 'codEnabled', 'upiEnabled']);
const ALLOWED_FIELDS = new Set([
  ...Object.keys(STRING_LIMITS), 'socialLinks', 'estimatedDeliveryDays', 'deliveryCharge',
  'freeDeliveryThreshold', ...BOOLEAN_FIELDS,
]);

function optionalText(value, field, maxLength) {
  if (value === null && NULLABLE_STRINGS.has(field)) return null;
  if (typeof value !== 'string') throw new HttpError(400, `${field} must be text${NULLABLE_STRINGS.has(field) ? ' or null' : ''}.`);
  const text = value.trim();
  if (!text && NULLABLE_STRINGS.has(field)) return null;
  if (!text) throw new HttpError(400, `${field} is required.`);
  if (text.length > maxLength) throw new HttpError(400, `${field} must be ${maxLength} characters or fewer.`);
  return text;
}

function validatePhone(value, field) {
  if (value === null) return null;
  if (!/^[0-9+() .-]{7,32}$/.test(value) || value.replace(/\D/g, '').length < 7) throw new HttpError(400, `${field} must be a valid phone number.`);
  return value;
}

function validateUrl(value, field, allowRelative = false) {
  if (value === null) return null;
  if (allowRelative && value.startsWith('/uploads/')) return value;
  let url;
  try { url = new URL(value); } catch { throw new HttpError(400, `${field} must be a valid HTTPS URL.`); }
  if (url.protocol !== 'https:') throw new HttpError(400, `${field} must use HTTPS.`);
  return url.toString();
}

function validateMoney(value, field, nullable = false) {
  if (nullable && (value === null || value === '')) return null;
  if ((typeof value !== 'number' && typeof value !== 'string') || !/^\d{1,8}(?:\.\d{1,2})?$/.test(String(value))) {
    throw new HttpError(400, `${field} must be a non-negative amount with up to two decimal places${nullable ? ' or blank' : ''}.`);
  }
  return Number(value).toFixed(2);
}

function validateSocialLinks(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'socialLinks must be an object.');
  const supported = ['instagram', 'facebook', 'youtube', 'tiktok'];
  if (Object.keys(value).some((key) => !supported.includes(key))) throw new HttpError(400, 'socialLinks contains an unsupported network.');
  return Object.fromEntries(supported.map((network) => {
    const input = value[network] ?? '';
    if (typeof input !== 'string' || input.length > 500) throw new HttpError(400, `socialLinks.${network} must be a URL up to 500 characters.`);
    const url = input.trim();
    return [network, url ? validateUrl(url, `socialLinks.${network}`) : ''];
  }));
}

function validateField(field, value) {
  if (STRING_LIMITS[field]) {
    const text = optionalText(value, field, STRING_LIMITS[field]);
    if (field === 'supportEmail' && text && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) throw new HttpError(400, 'supportEmail must be a valid email address.');
    if (field === 'contactPhone' || field === 'whatsappPhone') return validatePhone(text, field);
    if (field === 'businessLogoUrl') return validateUrl(text, field, true);
    if (field === 'upiId' && text && !(/^[A-Za-z0-9._-]{2,64}@[A-Za-z0-9.-]{2,64}$/.test(text) || /^\+?[0-9]{7,15}$/.test(text.replace(/[\s().-]/g, '')))) {
      throw new HttpError(400, 'upiId must be a UPI address or phone number.');
    }
    return text;
  }
  if (BOOLEAN_FIELDS.has(field)) {
    if (typeof value !== 'boolean') throw new HttpError(400, `${field} must be true or false.`);
    return value;
  }
  if (field === 'socialLinks') return validateSocialLinks(value);
  if (field === 'estimatedDeliveryDays') {
    const days = Number(value);
    if (!Number.isInteger(days) || days < 1 || days > 90) throw new HttpError(400, 'estimatedDeliveryDays must be between 1 and 90.');
    return days;
  }
  if (field === 'deliveryCharge') return validateMoney(value, field);
  if (field === 'freeDeliveryThreshold') return validateMoney(value, field, true);
  return value;
}

async function getPublicSettings(_request, response, next) {
  try {
    const settings = await getStoreSettings();
    if (!settings) throw new HttpError(503, 'Store settings are not configured. Apply the store settings database migration.');
    return response.status(200).json({ status: 'success', settings });
  } catch (error) { return next(error); }
}

async function getAdminSettings(_request, response, next) {
  return getPublicSettings(_request, response, next);
}

async function updateSettings(request, response, next) {
  try {
    const body = request.body;
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length === 0) {
      throw new HttpError(400, 'Provide store settings to save.');
    }
    const unknown = Object.keys(body).find((key) => !ALLOWED_FIELDS.has(key));
    if (unknown) throw new HttpError(400, `Unsupported setting: ${unknown}.`);
    const current = await getStoreSettings();
    if (!current) throw new HttpError(503, 'Store settings are not configured. Apply the store settings database migration.');
    const updated = { ...current };
    for (const [field, value] of Object.entries(body)) {
      updated[field] = field === 'socialLinks'
        ? validateField(field, { ...current.socialLinks, ...value })
        : validateField(field, value);
    }
    if (!updated.storeName || !updated.websiteTitle) throw new HttpError(400, 'Store name and website title are required.');
    if (updated.upiEnabled && !updated.upiId) throw new HttpError(400, 'Set a UPI ID or phone number before enabling manual UPI.');

    await pool.execute(`
      UPDATE store_settings SET
        store_name = ?, website_title = ?, business_logo_url = ?, contact_person = ?,
        contact_phone = ?, support_email = ?, whatsapp_phone = ?, business_address = ?,
        announcement = ?, store_description = ?, footer_information = ?, social_links = ?,
        estimated_delivery_days = ?, delivery_charge = ?, free_delivery_threshold = ?,
        service_available = ?, cod_enabled = ?, upi_enabled = ?, upi_id = ?, payment_instructions = ?,
        privacy_policy = ?, terms_conditions = ?, return_refund_policy = ?, shipping_policy = ?,
        updated_by = ?
      WHERE id = 1`, [
      updated.storeName, updated.websiteTitle, updated.businessLogoUrl, updated.contactPerson,
      updated.contactPhone, updated.supportEmail, updated.whatsappPhone, updated.businessAddress,
      updated.announcement, updated.storeDescription, updated.footerInformation, JSON.stringify(updated.socialLinks),
      updated.estimatedDeliveryDays, updated.deliveryCharge, updated.freeDeliveryThreshold,
      updated.serviceAvailable, updated.codEnabled, updated.upiEnabled, updated.upiId, updated.paymentInstructions,
      updated.privacyPolicy, updated.termsConditions, updated.returnRefundPolicy, updated.shippingPolicy,
      request.authenticatedUser.id,
    ]);
    const settings = await getStoreSettings();
    return response.status(200).json({ status: 'success', settings });
  } catch (error) { return next(error); }
}

module.exports = { getPublicSettings, getAdminSettings, updateSettings };
