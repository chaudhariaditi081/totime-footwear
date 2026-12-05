const { pool } = require('../config/database');

const SETTINGS_SELECT = `
  SELECT store_name AS storeName, website_title AS websiteTitle,
         business_logo_url AS businessLogoUrl, contact_person AS contactPerson,
         contact_phone AS contactPhone, support_email AS supportEmail,
         whatsapp_phone AS whatsappPhone, business_address AS businessAddress,
         announcement, store_description AS storeDescription,
         footer_information AS footerInformation, social_links AS socialLinks,
         estimated_delivery_days AS estimatedDeliveryDays,
         delivery_charge AS deliveryCharge, free_delivery_threshold AS freeDeliveryThreshold,
         service_available AS serviceAvailable, cod_enabled AS codEnabled,
         upi_enabled AS upiEnabled, upi_id AS upiId,
         payment_instructions AS paymentInstructions,
         privacy_policy AS privacyPolicy, terms_conditions AS termsConditions,
         return_refund_policy AS returnRefundPolicy, shipping_policy AS shippingPolicy
  FROM store_settings WHERE id = 1`;

const LEGACY_CHECKOUT_SETTINGS = Object.freeze({
  serviceAvailable: true, codEnabled: true, upiEnabled: true,
  deliveryCharge: '79.00', freeDeliveryThreshold: '999.00', estimatedDeliveryDays: 7,
});

function shapeSettings(row) {
  if (!row) return null;
  let socialLinks = row.socialLinks;
  if (typeof socialLinks === 'string') {
    try { socialLinks = JSON.parse(socialLinks); } catch { socialLinks = {}; }
  }
  return {
    ...row,
    socialLinks: socialLinks && typeof socialLinks === 'object' && !Array.isArray(socialLinks) ? socialLinks : {},
    estimatedDeliveryDays: Number(row.estimatedDeliveryDays),
    deliveryCharge: String(row.deliveryCharge),
    freeDeliveryThreshold: row.freeDeliveryThreshold === null ? null : String(row.freeDeliveryThreshold),
    serviceAvailable: Boolean(row.serviceAvailable),
    codEnabled: Boolean(row.codEnabled),
    upiEnabled: Boolean(row.upiEnabled),
  };
}

async function getStoreSettings(executor = pool) {
  const [rows] = await executor.query(SETTINGS_SELECT);
  return shapeSettings(rows[0]);
}

module.exports = { getStoreSettings, shapeSettings, LEGACY_CHECKOUT_SETTINGS };
