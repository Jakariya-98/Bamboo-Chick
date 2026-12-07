import Product from '../models/Product.js';
import Setting from '../models/Setting.js';
import { visibleSlides } from '../../../shared/homepage.mjs';

export async function imageUsage(req, res) {
  const [store, products] = await Promise.all([
    Setting.getStore(),
    Product.find().select('name images isActive').lean(),
  ]);
  res.json({
    homepage: store.homeImage,
    login: store.loginImage,
    slides: visibleSlides(store.homeSlides, products).map((s) => ({
      productId: s.product._id,
      url: s.image,
    })),
    products: products.map((p) => ({
      productId: p._id,
      name: p.name,
      images: p.images,
    })),
  });
}
