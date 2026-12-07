import { promises as fs } from 'fs';
import path from 'path';
import AboutPage from '../models/AboutPage.js';
import { uploadDir } from '../middleware/upload.js';
import { ApiError, asyncHandler } from '../utils/http.js';
import { validateContent } from '../utils/aboutContent.js';

// GET /api/about — readable without login, returning only editable public data.
export const getAbout = asyncHandler(async (_req, res) => {
  const page = await AboutPage.getPage();
  res.json(page.content);
});

// PUT /api/about — administrator only; validated, complete page state.
export const updateAbout = asyncHandler(async (req, res) => {
  const content = validateContent(req.body);
  const page = await AboutPage.getPage();
  page.content = content;
  page.markModified('content');
  await page.save();
  res.json(page.content);
});

// POST /api/about/upload — admin-only image uploads, compatible with existing
// /uploads static hosting, separate from the seller's generic video endpoint.
export const uploadAboutImage = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Choose an image to upload.');
  if (!/^image\/(jpeg|png|webp|gif)$/.test(req.file.mimetype)) {
    await fs.unlink(path.join(uploadDir, req.file.filename)).catch(() => {});
    throw new ApiError(400, 'Please choose a JPG, PNG, WebP, or GIF image.');
  }
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});
