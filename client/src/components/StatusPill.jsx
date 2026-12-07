const COLOURS = {
  Pending: 'amber', Shipped: '', Delivered: '', 'Cancellation requested': 'red', Cancelled: 'grey',
  // customization orders
  'New Enquiry': 'amber', 'Under Review': 'amber', 'Quote Sent': 'amber', Rejected: 'red',
};

export default function StatusPill({ status }) {
  return <span className={`pill ${COLOURS[status] ?? ''}`}>{status}</span>;
}
