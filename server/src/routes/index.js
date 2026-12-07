import {imageUsage} from '../controllers/imageUsage.js';
import { Router } from 'express';
import { protect, authorize, optionalAuth } from '../middleware/auth.js';
import * as custom from '../controllers/customController.js';
import * as enquiries from '../controllers/enquiryController.js';
import * as otp from '../controllers/otpController.js';
import * as auth from '../controllers/authController.js';
import * as products from '../controllers/productController.js';
import * as orders from '../controllers/orderController.js';
import * as reviews from '../controllers/reviewController.js';
import * as blogs from '../controllers/blogController.js';
import * as homepage from '../controllers/homepageController.js';
import * as settings from '../controllers/settingController.js';
import * as reports from '../controllers/reportController.js';
import * as manufacturer from '../controllers/manufacturerController.js';
import * as about from '../controllers/aboutController.js';
import * as notifications from '../controllers/notificationController.js';
import * as upload from '../controllers/uploadController.js';
import { uploadMedia, uploadAboutMedia, uploadBlogVideo, uploadSiteMedia } from '../middleware/upload.js';

import { createLoginLimit } from '../middleware/loginLimit.js';

const router = Router();
const loginLimit = createLoginLimit({max:120,windowMs:120000});
const registrationLimit = createLoginLimit({ max: 40, windowMs: 60000 });
const staff = [protect, authorize('seller', 'admin')];
const adminOnly = [protect, authorize('admin')];
const buyer = [protect, authorize('buyer')];

router.get('/health', (_req, res) => res.json({ ok: true, service: 'bamboo-chick-api' }));

/* ---------- Auth ---------- */
router.post('/auth/login', loginLimit, auth.login);
router.use(['/auth','/guest','/orders','/enquiries'],(_req,res,next)=>{res.set('Cache-Control','no-store');next();});
router.get('/auth/availability', otp.availability);
router.post('/auth/otp', registrationLimit, otp.start);
router.post('/auth/otp/:id/resend', otp.resend);
router.post('/auth/otp/:id/verify', otp.finish);
router.patch('/auth/staff/:id/decision', ...adminOnly, auth.decideStaff);
router.get('/auth/me', protect, auth.me);

/* ---------- Notifications ---------- */
router.get('/notifications', protect, notifications.list);
router.patch('/notifications/read-all', protect, notifications.readAll);
router.patch('/notifications/:id/read', protect, notifications.read);

router.post('/products/:id/requests',createLoginLimit({max:30}), custom.create);
router.get('/seller/requests',protect,authorize('seller'),custom.list);
router.patch('/seller/requests/:id',protect,authorize('seller'),custom.reply);
/* ---------- Buyer customization quotations ---------- */
router.get('/enquiries/options', enquiries.getOptions);
router.post('/enquiries/estimate', createLoginLimit({ max: 60 }), enquiries.estimate);
router.post('/enquiries', createLoginLimit({ max: 30 }), enquiries.create);
router.get('/enquiries/rates', ...adminOnly, enquiries.getRates);
router.put('/enquiries/rates', ...adminOnly, enquiries.saveRates);
router.get('/enquiries/my', enquiries.mine);
router.get('/enquiries/:id/view', enquiries.view);
router.patch('/enquiries/:id/accept', createLoginLimit({ max: 30 }), enquiries.accept);
router.patch('/enquiries/:id/cancel', createLoginLimit({ max: 30 }), enquiries.cancel);
/* staff: seller + admin review every customization request */
router.get('/enquiries', ...staff, enquiries.list);
router.get('/enquiries/:id/staff', ...staff, enquiries.staffDetail);
router.patch('/enquiries/:id/quote', ...staff, enquiries.sendQuote);
router.patch('/enquiries/:id/reject', ...staff, enquiries.reject);
router.patch('/enquiries/:id/status', ...staff, enquiries.updateStatus);

router.get('/guest/orders', orders.guestOrders);
router.get('/guest/notifications',custom.inbox);
router.patch('/guest/notifications/read-all',custom.read);
router.patch('/guest/notifications/:id/read',custom.read);

/* ---------- Products ---------- */
router.get('/products', products.listProducts);
router.post('/products/recommendations', products.recommend);
router.get('/products/:id', products.getProduct);
router.post('/products/images/upload', ...staff, uploadAboutMedia, upload.uploadFile);
router.post('/products', ...staff, products.createProduct);
router.put('/products/:id', ...staff, products.updateProduct);
router.delete('/products/:id', ...staff, products.deleteProduct);

/* ---------- Orders ---------- */
router.post('/orders/quote', orders.quote);
router.post('/orders', optionalAuth, orders.createOrder);
router.post('/orders/verify-receipt', protect, authorize('seller'), orders.verifyReceipt);
router.post('/orders/verified-cancellation', protect, authorize('seller'), orders.verifiedCancel);
router.patch('/orders/:id/courier-outcome', protect, authorize('seller'), orders.courierOutcome);
router.get('/orders/my', ...buyer, orders.myOrders);
router.get('/orders', ...staff, orders.listOrders);
router.get('/orders/:id', optionalAuth, orders.getOrder);
router.patch('/orders/:id/cancel-request', ...buyer, orders.requestCancel);
router.patch('/orders/:id/guest-cancel', createLoginLimit({ max: 30 }), orders.guestCancel);
router.patch('/orders/:id/status', ...staff, orders.updateStatus);
router.patch('/orders/:id/cancel-decision', protect, authorize('seller'), orders.decideCancel);

/* ---------- Reviews ---------- */
router.get('/reviews/product/:productId', reviews.productReviews);
router.post('/reviews/product/:productId', ...buyer, reviews.addReview);
router.get('/reviews', ...staff, reviews.allReviews);
router.patch('/reviews/:id/visibility', ...adminOnly, reviews.setVisibility);

/* ---------- Blogs ---------- */
router.get('/blogs', blogs.listBlogs);
router.get('/blogs/:id', blogs.getBlog);
router.put('/blogs/:id', ...staff, blogs.updateBlog);
router.post('/blogs/image', ...staff, uploadAboutMedia, upload.uploadFile);
router.post('/blogs/video', ...staff, uploadBlogVideo, upload.uploadFile);
router.post('/blogs', ...staff, blogs.createBlog);
router.delete('/blogs/:id', ...staff, blogs.deleteBlog);

/* ---------- About Us (public content + admin CMS + image uploads) ---------- */
router.get('/about', about.getAbout);
router.put('/about', ...adminOnly, about.updateAbout);
router.post('/about/upload', ...adminOnly, uploadAboutMedia, about.uploadAboutImage);

/* ---------- Legacy workshop media (displayed on Blog) + product uploads ---------- */
router.get('/manufacturer', manufacturer.getManufacturer);
router.delete('/manufacturer/media/:mediaId', ...adminOnly, manufacturer.deleteManufacturerMedia);
router.post('/uploads', ...staff, uploadMedia, upload.uploadFile);

/* ---------- Settings (taxes, delivery, discount) ---------- */
router.get('/images/usage', ...staff, imageUsage);
router.get('/settings', settings.getSettings);
router.put('/settings', ...staff, settings.updateSettings);
router.put('/settings/home-slider', ...staff, homepage.updateHomeSlides);
router.put('/settings/why-bamboo', ...adminOnly, homepage.updateWhyBamboo);
router.put('/settings/images', ...adminOnly, settings.updateImages);
router.post('/settings/images/upload', ...adminOnly, uploadSiteMedia, upload.uploadFile);

/* ---------- Reports & admin ---------- */
router.get('/reports/monthly', ...staff, reports.monthlySales);
router.get('/reports/overview', ...staff, reports.overview);
router.get('/reports/users', ...adminOnly, reports.listUsers);

export default router;
