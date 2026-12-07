import DashboardLayout from '../../components/DashboardLayout.jsx';

export default function AdminLayout() {
  const tabs = [
    ['/admin', 'System overview'],
    ['/admin/enquiries', 'Custom orders'],
    ['/admin/rates', 'Custom rates'],
    ['/admin/reviews', 'Reviews'],
    ['/admin/images', 'Site images'],
    ['/admin/why-bamboo', 'Why Bamboo content'],
    ['/admin/about', 'About Us content'],
    ['/admin/users', 'Users'],
    ['/admin/blogs', 'Blogs'],
    ['/admin/report', 'Monthly report']
  ];
  return <DashboardLayout title="Admin panel" tabs={tabs} />;
}
