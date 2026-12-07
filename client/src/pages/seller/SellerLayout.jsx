import { api } from '../../api/client.js';
import useFetch from '../../utils/useFetch.js';
import DashboardLayout from '../../components/DashboardLayout.jsx';

export default function SellerLayout() {
  // badge with the number of open cancellation requests
  const { data } = useFetch(async () => (await api.allOrders()).filter(o=>['Awaiting courier confirmation','Cancellation requested'].includes(o.status)), []);
  // badge with the number of customization requests waiting for approve / reject
  const { data: custom } = useFetch(async () => (await api.allEnquiries()).filter(e=>e.status==='New Enquiry'), []);
  const tabs = [
    ['/seller', 'Overview'],
    ['/seller/orders', 'Order slips'],
    ['/seller/cancellations', 'Cancellations', data?.length || 0],
    ['/seller/requests','Customization requests', custom?.length || 0],
    ['/seller/products', 'Price & stock'],
    ['/seller/home-slider', 'Homepage slider'],
    ['/seller/offers', 'Discounts & taxes'],
    ['/seller/reviews', 'Reviews'],
    ['/seller/blogs', 'Blogs'],
    ['/seller/report', 'Monthly report']
  ];
  return <DashboardLayout title="Seller dashboard" tabs={tabs} />;
}
