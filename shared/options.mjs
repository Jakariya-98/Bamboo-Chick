/** Canonical values for product, order and editor selectors. */
export const CURTAIN_CATEGORIES = Object.freeze(['Roll-Up', 'Roman', 'Outdoor', 'Matchstick', 'Door']);
export const PRODUCT_GROUPS = Object.freeze(['Bamboo Curtains', 'Bamboo Lamps', 'Bamboo Crafts', 'Bamboo Decorations']);
export const CATEGORIES = Object.freeze([...CURTAIN_CATEGORIES, ...PRODUCT_GROUPS.slice(1)]);
export const SEARCH_CATEGORIES = Object.freeze([...PRODUCT_GROUPS, ...CURTAIN_CATEGORIES]);
export const isCurtain = category => CURTAIN_CATEGORIES.includes(category);
export const productGroup = category => isCurtain(category) ? PRODUCT_GROUPS[0] : category;
export const matchesCategory = (category, selected) => !selected || category === selected || productGroup(category) === selected;
export const TONES = Object.freeze(['natural', 'honey', 'walnut', 'charcoal', 'ivory']);
export const ORDER_STATUS = Object.freeze(['Pending', 'Packed', 'Awaiting courier confirmation', 'Picked up', 'Shipped', 'Delivered', 'Cancellation requested', 'Cancelled']);
