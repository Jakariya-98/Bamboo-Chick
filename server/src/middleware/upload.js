import path from 'path';
import { VIDEO_LIMIT, VIDEO_TYPES } from '../../../shared/rules.mjs';
import fs from 'fs';
import { promises as fsp } from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { ApiError } from '../utils/http.js';

// Keep the upload folder next to the server, independent of process.cwd().
export const uploadDir = fileURLToPath(new URL('../../uploads/', import.meta.url));
fs.mkdirSync(uploadDir, { recursive: true });

const imageExtensions = new Map([
  ['image/jpeg', '.jpg'], ['image/png', '.png'],
  ['image/webp', '.webp'], ['image/gif', '.gif']
]);
const allowedMedia = new Set([...imageExtensions.keys(), 'video/mp4', 'video/webm', 'video/quicktime']);
const maxMediaBytes = VIDEO_LIMIT;
const videoExtensions = new Map([['video/mp4','.mp4'],['video/webm','.webm'],['video/quicktime','.mov']]);
const maxAboutImageBytes = 10 * 1024 * 1024;

function isImageBytes(bytes, mime) {
  if (mime === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === 'image/png') return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  if (mime === 'image/webp') return bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (mime === 'image/gif') return bytes.length >= 6 && ['GIF87a', 'GIF89a'].includes(bytes.toString('ascii', 0, 6));
  return false;
}

async function parseUpload(req, _res, next, { maxBytes, allowedTypes, imagesOnly = false, prefix = '' }) {
  let createdFile = null;
  try {
    const contentType = req.headers['content-type'] || '';
    const match = contentType.match(/multipart\/form-data;\s*boundary=(?:"([^"]+)"|([^;]+))/i);
    if (!match) throw new ApiError(400, 'Upload must use multipart form data.');
    if (Number(req.headers['content-length'] || 0) > maxBytes + 64 * 1024)
      throw new ApiError(413, `File too large. Maximum size is ${Math.floor(maxBytes / 1000000)} MB.`);

    const chunks = [];
    let total = 0;
    for await (const chunk of req) {
      total += chunk.length;
      if (total > maxBytes + 64 * 1024)
        throw new ApiError(413, `File too large. Maximum size is ${Math.floor(maxBytes / 1000000)} MB.`);
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);
    const boundary = Buffer.from(`--${match[1] || match[2]}`);
    req.body = {};
    let cursor = 0;
    while (true) {
      const start = buffer.indexOf(boundary, cursor);
      if (start < 0) break;
      let partStart = start + boundary.length;
      if (buffer.subarray(partStart, partStart + 2).toString() === '--') break;
      if (buffer.subarray(partStart, partStart + 2).toString() === '\r\n') partStart += 2;
      const nextBoundary = buffer.indexOf(boundary, partStart);
      if (nextBoundary < 0) break;
      let part = buffer.subarray(partStart, nextBoundary);
      if (part.subarray(part.length - 2).toString() === '\r\n') part = part.subarray(0, part.length - 2);
      const splitAt = part.indexOf(Buffer.from('\r\n\r\n'));
      if (splitAt < 0) { cursor = nextBoundary; continue; }

      const headerText = part.subarray(0, splitAt).toString('utf8');
      const data = part.subarray(splitAt + 4);
      const disposition = headerText.match(/content-disposition:\s*form-data;\s*name="([^"]+)"(?:;\s*filename="([^"]*)")?/i);
      if (!disposition) { cursor = nextBoundary; continue; }
      const fieldName = disposition[1];
      const filename = disposition[2];
      if (filename !== undefined) {
        if (fieldName !== 'file' || !filename || req.file) throw new ApiError(400, 'Choose one file to upload.');
        if (data.length > maxBytes) throw new ApiError(413, `File too large. Maximum size is ${Math.floor(maxBytes / 1000000)} MB.`);
        const mimeMatch = headerText.match(/content-type:\s*([^\r\n]+)/i);
        const mimetype = (mimeMatch?.[1] || 'application/octet-stream').trim().toLowerCase();
        if (!allowedTypes.has(mimetype)) throw new ApiError(400, imagesOnly ? 'Choose a JPG, PNG, WebP or GIF image.' : 'Unsupported media format.');
        // MIME headers are supplied by the browser and are not a proof of file type.
        // Validate image signatures and set a trusted extension before static serving.
        if (imageExtensions.has(mimetype) && !isImageBytes(data, mimetype))
          throw new ApiError(400, 'The file content does not match the selected image type.');
        const extension = imageExtensions.get(mimetype) || videoExtensions.get(mimetype);
        if (videoExtensions.has(mimetype)) {
          const valid = mimetype === 'video/webm' ? data.subarray(0,4).equals(Buffer.from('1a45dfa3','hex')) : data.length >= 12 && data.toString('ascii',4,8) === 'ftyp';
          if (!valid) throw new ApiError(400, 'The file content does not match the selected video format.');
        }
        const storedName = `${prefix}${Date.now()}-${crypto.randomBytes(8).toString('hex')}${extension}`;
        await fsp.writeFile(path.join(uploadDir, storedName), data, { flag: 'wx' });
        createdFile = storedName;
        req.file = { filename: storedName, originalname: filename, mimetype, size: data.length };
      } else {
        req.body[fieldName] = data.toString('utf8');
      }
      cursor = nextBoundary;
    }
    if (!req.file) throw new ApiError(400, 'Choose a file to upload.');
    next();
  } catch (err) {
    if (createdFile) await fsp.unlink(path.join(uploadDir, createdFile)).catch(() => {});
    next(err);
  }
}

// Existing manufacturer/product upload flow (images and video).
export function uploadMedia(req, res, next) {
  return parseUpload(req, res, next, { maxBytes: maxMediaBytes, allowedTypes: allowedMedia });
}

// About Us admin images have a smaller, image-only limit.
export function uploadAboutMedia(req, res, next) {
  return parseUpload(req, res, next, { maxBytes: maxAboutImageBytes, allowedTypes: new Set(imageExtensions.keys()), imagesOnly: true });
}

export function uploadBlogVideo(req,res,next) { return parseUpload(req,res,next,{maxBytes:VIDEO_LIMIT,allowedTypes:new Set(VIDEO_TYPES)}); }

// Dedicated admin branding uploads cannot be generated by the product upload endpoint.
export function uploadSiteMedia(req, res, next) {
  return parseUpload(req, res, next, { maxBytes: maxAboutImageBytes, allowedTypes: new Set(imageExtensions.keys()), imagesOnly: true, prefix: 'site-' });
}
