import '../config/env.js';
import mongoose from 'mongoose';
import {connectDB} from '../config/db.js';
import Product from '../models/Product.js';

const PRODUCTS = [
  { name: 'Classic Roll-Up Chick', category: 'Roll-Up', tone: 'natural', basePrice: 2400, stock: 42, tags: ['living', 'bedroom', 'light', 'mid'], description: 'Hand-split natural bamboo with cotton cords. Rolls up to let soft, filtered light in.' },
  { name: 'Honey Roman Blind', category: 'Roman', tone: 'honey', basePrice: 3900, stock: 18, tags: ['living', 'privacy', 'high'], description: 'Folds into neat pleats. Lined option blocks up to 80% light for privacy.' },
  { name: 'Walnut Tortoise Weave', category: 'Roman', tone: 'walnut', basePrice: 4600, stock: 9, tags: ['bedroom', 'privacy', 'high'], description: 'Dark-stained tortoise weave for a warm, premium look in bedrooms and studies.' },
  { name: 'Outdoor Split-Bamboo Chick', category: 'Outdoor', tone: 'natural', basePrice: 3200, stock: 25, tags: ['balcony', 'outdoor', 'mid'], description: 'Weather-treated split bamboo for verandas and balconies. Blocks sun and rain splash.' },
  { name: 'Charcoal Matchstick Blind', category: 'Matchstick', tone: 'charcoal', basePrice: 2100, stock: 31, tags: ['living', 'bedroom', 'light', 'low'], description: 'Fine matchstick slats with a modern charcoal finish.' },
  { name: 'Bamboo Bead Door Curtain', category: 'Door', tone: 'honey', basePrice: 1500, stock: 50, tags: ['door', 'light', 'low'], description: 'Strings of bamboo beads for doorways — airflow with a touch of privacy.' },
  { name: 'Ivory Light-Filter Roll-Up', category: 'Roll-Up', tone: 'ivory', basePrice: 2700, stock: 6, tags: ['bedroom', 'living', 'light', 'mid'], description: 'Bleached bamboo for bright, airy rooms. Pairs well with white walls.' },
  { name: 'Heavy-Duty Veranda Chick', category: 'Outdoor', tone: 'walnut', basePrice: 5200, stock: 12, tags: ['balcony', 'outdoor', 'privacy', 'high'], description: 'Thick slats with PVC edging for large verandas and rooftop sit-outs.' }
];

try {
  await connectDB();
  if (!(await Product.exists({}))) {
    await Product.insertMany(PRODUCTS);
    console.log('Added the original bamboo catalogue.');
  } else console.log('Catalogue already contains products.');
} finally { await mongoose.disconnect(); }
