import { createContext, useContext } from 'react';

export const DEFAULT_STORE_SETTINGS = {
  storeName: 'TIKE FOOTWEAR',
  websiteTitle: 'TIKE FOOTWEAR | Premium Footwear',
  businessLogoUrl: '',
  contactPerson: 'Pradeep Tike',
  contactPhone: '+91 98927 69060',
  supportEmail: 'support@tikefootwear.com',
  whatsappPhone: '+91 98927 69060',
  businessAddress: 'Shop No. 6, Jawaharlal Road, Pant Nagar, Opposite Pant Nagar Railway Station, Ghatkopar East, Mumbai - 400075, Maharashtra, India.',
  announcement: '',
  storeDescription: 'Comfort for every day. Confidence in every step.',
  footerInformation: '',
  socialLinks: {},
  estimatedDeliveryDays: 7,
  deliveryCharge: '79.00',
  freeDeliveryThreshold: '999.00',
  serviceAvailable: true,
  codEnabled: true,
  upiEnabled: true,
  upiId: '+91 98927 69060',
  paymentInstructions: 'Pay using Google Pay or UPI to the configured payment contact, then enter your transaction reference. Your order remains pending until an administrator verifies the payment.',
  privacyPolicy: '',
  termsConditions: '',
  returnRefundPolicy: '',
  shippingPolicy: '',
};

export const StoreSettingsContext = createContext({ settings: DEFAULT_STORE_SETTINGS, settingsLoaded: false, refreshSettings: async () => {} });

export function useStoreSettings() {
  return useContext(StoreSettingsContext);
}
