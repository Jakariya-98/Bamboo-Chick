import mongoose from 'mongoose';
import initialContent from '../data/aboutDefaults.js';
import { CLIENT_LOGO_REVISION, mergeProfileClientLogos } from '../utils/aboutClientLogos.js';

// One editable public page. Content is intentionally data, not JSX/HTML: it stays
// portable to another admin UI or a future CMS, and React safely escapes copy.
const aboutPageSchema = new mongoose.Schema({
  key: { type: String, unique: true, default: 'about-us' },
  clientLogoRevision: { type: Number, default: 0 },
  content: { type: mongoose.Schema.Types.Mixed, default: () => structuredClone(initialContent) }
}, { timestamps: true });

aboutPageSchema.statics.getPage = async function () {
  let page = await this.findOne({ key: 'about-us' });
  if (!page) {
    try { page = await this.create({ key: 'about-us' }); }
    catch (error) {
      if (error.code !== 11000) throw error;
      page = await this.findOne({ key: 'about-us' });
    }
  }
  // Existing sites get the complete 201-logo collection on their first read
  // without losing customized text, project photos, or admin-uploaded logos.
  // The revision is saved so subsequent administrator deletions stay deleted.
  if ((page.clientLogoRevision ?? 0) < CLIENT_LOGO_REVISION) {
    page.content = { ...page.content, clients: mergeProfileClientLogos(page.content?.clients) };
    page.clientLogoRevision = CLIENT_LOGO_REVISION;
    page.markModified('content');
    await page.save();
  }
  return page;
};

export default mongoose.model('AboutPage', aboutPageSchema);
