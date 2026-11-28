import { useParams, Link } from 'react-router-dom';
import { Container } from 'react-bootstrap';

const policies = {
  tracking: { title: 'Track Your Order', body: 'Once your order is dispatched, we share a tracking link on WhatsApp and email. For help, contact us on +91 98765 43210.' },
  shipping: { title: 'Shipping Information', body: 'Free shipping on orders above ₹999. Orders are dispatched within 24 hours. Delivery takes 3–7 working days.' },
  returns: { title: 'Size Exchange & Returns', body: 'Unworn items in original packaging can be exchanged or returned within 7 days of delivery.' },
  cancellation: { title: 'Cancellation Policy', body: 'Orders can be cancelled before dispatch for a full refund. After dispatch, please use the returns process.' },
  privacy: { title: 'Privacy Policy', body: 'We use your details only to process your order and contact you about it. We never sell your data.' },
  faqs: { title: 'FAQs', body: 'How do I find my size? Use the Size & Fit Guide on every product page. Still unsure? Message us on WhatsApp.' },
};

export default function Policy() {
  const { slug } = useParams();
  const policy = policies[slug];

  return (
    <Container className="py-5" style={{ maxWidth: 720 }}>
      {policy ? (
        <>
          <h2 className="fw-bold mb-3">{policy.title}</h2>
          <p className="text-muted">{policy.body}</p>
        </>
      ) : (
        <h3>Page not found</h3>
      )}
      <Link to="/contact" className="btn btn-brand mt-3">Back to Contact</Link>
    </Container>
  );
}