import { useParams, Link } from 'react-router-dom';
import { Container } from 'react-bootstrap';
import { useStoreSettings } from '../context/storeSettings.js';

const policies = {
  tracking: { title: 'Order Tracking', body: 'Order tracking is not available in this website demo. For an order enquiry, contact TIKE FOOTWEAR at +91 98927 69060 or support@tikefootwear.com.' },
  shipping: { title: 'Shipping Information', body: 'Shipping charges, dispatch times and delivery estimates have not been confirmed by the business. Please contact TIKE FOOTWEAR before ordering. The amounts currently displayed at checkout are demo calculations and require confirmation.' },
  returns: { title: 'Returns & Exchanges', body: 'Return and exchange eligibility, item conditions, time limits and request steps are pending confirmation from TIKE FOOTWEAR. Please contact the business before relying on a return or exchange.' },
  cancellation: { title: 'Cancellation Policy', body: 'Cancellation eligibility and any order-stage cutoffs are pending confirmation from TIKE FOOTWEAR. This website does not currently provide a self-service cancellation feature. Contact the business with an order enquiry.' },
  refunds: { title: 'Refund Information', body: 'Refund eligibility, payment method and processing time have not been confirmed by the business. No refund period or guarantee is stated here. Please contact TIKE FOOTWEAR about a specific order.' },
  faqs: { title: 'FAQs', body: 'The website demo currently offers Cash on Delivery only. Delivery, return, cancellation and refund details are pending confirmation. For support, call +91 98927 69060 or email support@tikefootwear.com.' },
};

const privacySections = [
  { title: '1. Introduction', paragraphs: ['TIKE FOOTWEAR, operated by Pradeep Tike, respects your privacy and is committed to protecting your personal information. This Privacy Policy explains how we collect, use, process, store and protect your personal information when you access https://tikefootwear.com, purchase our products or communicate with our customer support team.'] },
  { title: '2. Information We Collect', paragraphs: ['We may collect the following information:'], bullets: ['Full name', 'Email address', 'Mobile number', 'Billing and shipping address', 'Account and login information', 'Order and transaction details', 'Payment transaction references', 'IP address and device information', 'Browser information', 'Shopping preferences', 'Customer feedback and reviews', 'Customer support communications', 'Cookies and website usage information'] },
  { title: '3. How We Use Your Information', paragraphs: ['We may use your personal information for the following purposes:'], bullets: ['Processing and fulfilling customer orders.', 'Managing customer accounts.', 'Processing payments, refunds and exchanges.', 'Providing shipping and delivery updates.', 'Providing customer support.', 'Improving website functionality and shopping experience.', 'Preventing fraudulent transactions and unauthorized access.', 'Sending promotional offers with appropriate consent.', 'Maintaining business and transaction records.', 'Complying with applicable legal and regulatory requirements.'] },
  { title: '4. Consent', paragraphs: ['We process personal information based on consent or other grounds permitted under applicable law.', 'Where consent is required, customers may withdraw their consent by contacting support@tikefootwear.com.', 'Withdrawal of consent may affect our ability to provide certain services but does not invalidate lawful processing completed before withdrawal.'] },
  { title: '5. Payment Security', paragraphs: ['Online payments may be processed through third-party payment gateway providers.', 'TIKE FOOTWEAR does not request customers to disclose their UPI PIN, ATM PIN, banking password or payment OTP to our employees or customer support representatives.', 'Customers should complete payments only through authorized payment channels.'] },
  { title: '6. Cookies and Tracking Technologies', paragraphs: ['Our website may use cookies and similar technologies for:'], bullets: ['Website functionality.', 'Shopping cart management.', 'Customer authentication.', 'Website analytics.', 'Personalized shopping experiences.', 'Advertising and remarketing, where permitted.'], after: 'Customers may manage cookie preferences through available website controls or browser settings.' },
  { title: '7. Sharing of Personal Information', paragraphs: ['We may share necessary personal information with:'], bullets: ['Payment gateway providers.', 'Courier and logistics partners.', 'Website hosting and technology providers.', 'Analytics and marketing service providers.', 'Customer support service providers.', 'Government and regulatory authorities where legally required.'], after: 'TIKE FOOTWEAR does not sell customers’ personal information to third parties.' },
  { title: '8. Data Protection and Security', paragraphs: ['TIKE FOOTWEAR is committed to implementing reasonable technical and organizational safeguards to protect personal information against unauthorized access, disclosure, alteration, misuse and loss.', 'However, no internet-based system can guarantee absolute security.', 'In the event of a personal data breach, we will take appropriate action and provide notifications where required under applicable law.'] },
  { title: '9. Data Retention', paragraphs: ['We retain personal information only for as long as reasonably necessary to:'], bullets: ['Complete customer orders.', 'Provide customer support.', 'Process refunds and exchanges.', 'Maintain accounting and taxation records.', 'Resolve disputes.', 'Prevent fraud.', 'Comply with applicable legal obligations.'], after: 'Personal information that is no longer required will be deleted or anonymized, subject to applicable legal requirements.' },
  { title: '10. Customer Privacy Rights', paragraphs: ['Subject to applicable Indian laws, customers may have the right to:'], bullets: ['Access information about their personal data.', 'Correct inaccurate personal information.', 'Update incomplete information.', 'Request erasure of eligible personal information.', 'Withdraw consent.', 'Unsubscribe from promotional communications.', 'Submit privacy-related complaints.', 'Nominate another individual to exercise applicable rights in accordance with law.'], after: 'Customers may exercise these rights by contacting support@tikefootwear.com.' },
  { title: '11. Marketing Communications', paragraphs: ['TIKE FOOTWEAR may send promotional offers, discounts, product announcements and marketing communications through email, SMS or WhatsApp where legally permitted.', 'Customers may unsubscribe from promotional communications at any time.', 'Essential order confirmations, payment notifications and delivery updates may continue.'] },
  { title: '12. Children’s Privacy', paragraphs: ['Our website is intended for individuals who are legally eligible to enter into purchase agreements.', 'Individuals under 18 years of age should use our website under the supervision of a parent or legal guardian.', 'Where children’s personal information is processed, applicable parental consent and child data protection requirements will be followed.'] },
  { title: '13. Third-Party Websites', paragraphs: ['Our website may contain links to third-party websites, payment platforms or external services.', 'TIKE FOOTWEAR is not responsible for the independent privacy practices, content or security measures of third-party websites.', 'Customers are encouraged to review their respective privacy policies.'] },
  { title: '14. Account Deletion', paragraphs: ['Customers may request deletion of their website account by contacting support@tikefootwear.com.', 'Certain information may be retained where necessary to comply with legal, accounting, taxation, fraud prevention or dispute resolution requirements.'] },
  { title: '15. International Data Processing', paragraphs: ['Personal information may be processed by authorized service providers located in India or other permitted jurisdictions, subject to applicable Indian data protection laws and restrictions.'] },
  { title: '16. Applicable Laws', paragraphs: ['This Privacy Policy is governed by applicable Indian laws, including relevant provisions of:'], bullets: ['Digital Personal Data Protection Act, 2023.', 'Applicable Digital Personal Data Protection Rules.', 'Information Technology Act, 2000.', 'Consumer Protection Act, 2019.', 'Consumer Protection (E-Commerce) Rules, 2020.', 'Other applicable laws and regulations.'] },
  { title: '17. Grievance Redressal', paragraphs: ['Customers may submit privacy-related complaints, data protection requests or grievances through the following contact details:'], details: ['Grievance Officer: Pradeep Tike', 'Designation: Proprietor', 'Business Name: TIKE FOOTWEAR', 'Email: support@tikefootwear.com', 'Contact Number: +91 98927 69060'], after: 'We will acknowledge consumer grievances within 48 hours and seek to resolve them within one month of receipt, or within any shorter period required by applicable law.' },
  { title: '18. Changes to This Privacy Policy', paragraphs: ['TIKE FOOTWEAR reserves the right to update this Privacy Policy to reflect changes in business practices, technology or applicable legal requirements.', 'Updated versions will be published on our website with the revised Last Updated Date.', 'Additional notice or consent will be obtained where legally required.'] },
  { title: '19. Governing Law and Jurisdiction', paragraphs: ['This Privacy Policy shall be governed by the laws of India.', 'Subject to applicable statutory consumer rights and jurisdictional requirements, disputes shall be subject to the jurisdiction of competent courts in Mumbai, Maharashtra, India.'] },
  { title: '20. Contact Information', details: ['Business Name: TIKE FOOTWEAR', 'Proprietor: Pradeep Tike', 'Website: https://tikefootwear.com', 'Email: support@tikefootwear.com', 'Customer Support: +91 98927 69060'], paragraphs: ['Business Address:'], address: ['TIKE FOOTWEAR,', 'Shop No. 6, Jawaharlal Road,', 'Pant Nagar, Opposite Pant Nagar Railway Station,', 'Ghatkopar East, Mumbai – 400075,', 'Maharashtra, India.'] },
];

function PrivacyPolicy() {
  return (
    <article className="privacy-policy">
      <div className="privacy-policy-heading">
        <span className="eyebrow">TIKE FOOTWEAR</span>
        <h1>Privacy Policy</h1>
        <p><strong>Effective Date:</strong> 28 November 2026 <span aria-hidden="true">·</span> <strong>Last Updated:</strong> 28 November 2026</p>
      </div>
      {privacySections.map((section) => (
        <section className="privacy-policy-section" key={section.title}>
          <h2>{section.title}</h2>
          {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          {section.bullets && <ul>{section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>}
          {section.details && <div className="privacy-policy-details">{section.details.map((line) => <p key={line}>{line}</p>)}</div>}
          {section.address && <address>{section.address.map((line) => <span key={line}>{line}<br /></span>)}</address>}
          {section.after && <p>{section.after}</p>}
        </section>
      ))}
      <p className="privacy-policy-copyright">© 2026 TIKE FOOTWEAR. All Rights Reserved.</p>
    </article>
  );
}

export default function Policy() {
  const { slug } = useParams();
  const { settings } = useStoreSettings();
  const policy = policies[slug];
  const configurablePolicies = {
    privacy: settings.privacyPolicy,
    terms: settings.termsConditions,
    returns: settings.returnRefundPolicy,
    refunds: settings.returnRefundPolicy,
    shipping: settings.shippingPolicy,
  };
  const configuredPolicy = configurablePolicies[slug]?.trim();
  const configuredTitles = { privacy: 'Privacy Policy', terms: 'Terms and Conditions', returns: 'Return and Refund Policy', refunds: 'Return and Refund Policy', shipping: 'Shipping Policy' };

  return (
    <Container className="py-5 policy-page" style={{ maxWidth: slug === 'privacy' ? 900 : 720 }}>
      {configuredPolicy ? <article className="account-panel"><h1 className="h3 fw-bold mb-3">{configuredTitles[slug]}</h1><div className="policy-configured-copy">{configuredPolicy}</div></article> : slug === 'privacy' ? <PrivacyPolicy /> : policy ? (
        <>
          <h2 className="fw-bold mb-3">{policy.title}</h2>
          <p className="text-muted">{policy.body}</p>
        </>
      ) : slug === 'terms' ? <><h2 className="fw-bold mb-3">Terms and Conditions</h2><p className="text-muted">Terms and conditions have not been provided by the business yet.</p></> : (
        <h3>Page not found</h3>
      )}
      <Link to="/contact" className="btn btn-brand mt-3">Back to Contact</Link>
    </Container>
  );
}
