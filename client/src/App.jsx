import { Navigate, useParams, Route, Routes } from 'react-router';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import ReviewsTable from './components/ReviewsTable.jsx';

import Home from './pages/Home.jsx';
import About from './pages/About.jsx';
import Shop from './pages/Shop.jsx';
import ProductDetail from './pages/ProductDetail.jsx';
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import OrderSlip from './pages/OrderSlip.jsx';
import MyOrders from './pages/MyOrders.jsx';
import Configure from './pages/Configure.jsx';
import Enquiries, { QuotationLink, CustomSlip } from './pages/Enquiries.jsx';
import Blog from './pages/Blog.jsx';
import BlogDetail from './pages/BlogDetail.jsx';
import Login from './pages/Login.jsx';
import NotFound from './pages/NotFound.jsx';

import Requests, { AdminCustomOrders } from './pages/seller/Requests.jsx';
import EnquiryRates from './pages/admin/EnquiryRates.jsx';
import SellerHomeSlider from './pages/seller/SellerHomeSlider.jsx';
import AdminWhyBamboo from './pages/admin/AdminWhyBamboo.jsx';
import SellerLayout from './pages/seller/SellerLayout.jsx';
import SellerOverview from './pages/seller/SellerOverview.jsx';
import SellerOrders from './pages/seller/SellerOrders.jsx';
import SellerCancellations from './pages/seller/SellerCancellations.jsx';
import SellerProducts from './pages/seller/SellerProducts.jsx';
import SellerOffers from './pages/seller/SellerOffers.jsx';
import SellerBlogs from './pages/seller/SellerBlogs.jsx';
import SellerReport from './pages/seller/SellerReport.jsx';

import AdminLayout from './pages/admin/AdminLayout.jsx';
import AdminOverview from './pages/admin/AdminOverview.jsx';
import AdminUsers from './pages/admin/AdminUsers.jsx';
import AdminImages from './pages/admin/AdminImages.jsx';
import AdminAbout from './pages/admin/AdminAbout.jsx';



function CustomizeRedirect() {
  const { id } = useParams();
  return <Navigate to={`/configure?product=${encodeURIComponent(id)}`} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Public */}
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="shop" element={<Shop />} />
        <Route path="product/:id" element={<ProductDetail />} />
        <Route path="blog" element={<Blog />} />
        <Route path="blog/:id" element={<BlogDetail />} />
        <Route path="configure" element={<Configure />} />
        <Route path="enquiries" element={<Enquiries />} />
        <Route path="quotation/:id" element={<QuotationLink />} />
        <Route path="customize" element={<Navigate to="/shop" replace />} />
        <Route path="customize/:id" element={<CustomizeRedirect />} />
        <Route path="manufacturer" element={<Navigate to="/blog" replace />} />
        <Route path="cart" element={<Cart />} />
        <Route path="login" element={<Login key="staff-login" />} />
        <Route path="seller/login" element={<Login key="seller-login" initialRole="seller" />} />
        <Route path="admin/login" element={<Login key="admin-login" initialRole="admin" />} />
        <Route path="register" element={<Navigate to="/login" replace />} />

        {/* Guest checkout and legacy buyer orders */}
        <Route path="checkout" element={<Checkout />} />
        <Route path="orders" element={<MyOrders />} />
        {/* Guest receipt is local; server order reads remain owner/staff only. */}
        <Route path="orders/custom/:id" element={<CustomSlip />} />
        <Route path="orders/:id" element={<OrderSlip />} />

        {/* Seller */}
        <Route path="seller" element={<ProtectedRoute roles={['seller']}><SellerLayout /></ProtectedRoute>}>
          <Route index element={<SellerOverview />} />
          <Route path="orders" element={<SellerOrders />} />
          <Route path="cancellations" element={<SellerCancellations />} />
          <Route path="products" element={<SellerProducts />} />
          <Route path="requests" element={<Requests/>}/>
          <Route path="requests/:id" element={<CustomSlip staff="seller" />}/>
          <Route path="home-slider" element={<SellerHomeSlider />} />
          <Route path="offers" element={<SellerOffers />} />
          <Route path="reviews" element={<ReviewsTable />} />
          <Route path="blogs" element={<SellerBlogs />} />
          <Route path="report" element={<SellerReport />} />
        </Route>

        {/* Admin */}
        <Route path="admin" element={<ProtectedRoute roles={['admin']}><AdminLayout /></ProtectedRoute>}>
          <Route index element={<AdminOverview />} />
          <Route path="enquiries" element={<AdminCustomOrders />} />
          <Route path="enquiries/:id" element={<CustomSlip staff="admin" />} />
          <Route path="rates" element={<EnquiryRates />} />
          <Route path="reviews" element={<ReviewsTable moderate />} />
          <Route path="manufacturer" element={<Navigate to="/admin/blogs" replace />} />
          <Route path="images" element={<AdminImages />} />
          <Route path="why-bamboo" element={<AdminWhyBamboo />} />
          <Route path="about" element={<AdminAbout />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="blogs" element={<SellerBlogs />} />
          <Route path="report" element={<SellerReport />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
