// Maya (Groceries Manager): turning "add 2 lbs chicken, milk and a dozen eggs" into list items, sorting them
// by aisle, and links to search each item at stores and coupon sites. Used by the app and the server.

export const AISLES = ['Produce', 'Meat & seafood', 'Dairy & eggs', 'Bakery', 'Deli', 'Frozen', 'Pantry', 'Snacks', 'Drinks', 'Household', 'Personal care', 'Baby & pets', 'Other'];

const AISLE_WORDS = [
  ['Produce', 'apple banana orange lemon lime grape berry berries strawberr blueberr raspberr avocado tomato potato onion garlic lettuce spinach kale salad carrot celery cucumber pepper broccoli cauliflower zucchini squash mushroom corn herb cilantro parsley basil ginger fruit vegetable veggie melon watermelon pear peach plum mango pineapple'],
  ['Meat & seafood', 'chicken beef steak pork bacon sausage turkey ham ground lamb salmon tuna shrimp fish tilapia cod crab meat ribs brisket hot dog'],
  ['Dairy & eggs', 'milk egg eggs cheese butter yogurt cream sour cream half and half creamer cottage mozzarella cheddar parmesan'],
  ['Bakery', 'bread bagel bun buns roll rolls tortilla croissant muffin cake donut baguette pita'],
  ['Deli', 'deli sliced turkey salami hummus rotisserie'],
  ['Frozen', 'frozen ice cream pizza waffle popsicle'],
  ['Pantry', 'rice pasta noodle flour sugar salt oil olive vinegar sauce ketchup mustard mayo spice cereal oat oats oatmeal bean beans soup broth can canned peanut butter jelly jam honey syrup coffee tea baking spaghetti lentil quinoa salsa seasoning shells taco gravy stuffing marinara pesto ramen macaroni crouton breadcrumbs yeast vanilla cocoa sprinkles'],
  ['Snacks', 'chip chips cracker crackers cookie cookies pretzel popcorn nuts granola bar candy chocolate trail mix'],
  ['Drinks', 'water soda juice sparkling seltzer beer wine kombucha gatorade energy drink lemonade'],
  ['Household', 'paper towel towels toilet paper napkin trash bag bags foil wrap dish soap detergent cleaner bleach sponge battery batteries light bulb plates cups'],
  ['Personal care', 'shampoo conditioner toothpaste toothbrush deodorant soap lotion razor floss tissue tissues sunscreen'],
  ['Baby & pets', 'diaper diapers wipes formula baby dog cat pet litter'],
];

const PHRASES = [['ice cream', 'Frozen'], ['peanut butter', 'Pantry'], ['almond butter', 'Pantry'], ['paper towel', 'Household'], ['toilet paper', 'Household'],
  ['trash bag', 'Household'], ['dish soap', 'Household'], ['hot dog', 'Meat & seafood'], ['trail mix', 'Snacks'], ['sour cream', 'Dairy & eggs'], ['half and half', 'Dairy & eggs'],
  ['energy drink', 'Drinks'], ['light bulb', 'Household'], ['dog food', 'Baby & pets'], ['cat food', 'Baby & pets'], ['baby food', 'Baby & pets']];
const WORDS = new Map();
for (const [aisle, words] of AISLE_WORDS) for (const w of words.split(' ')) if (!WORDS.has(w)) WORDS.set(w, aisle);
const aisleOfWord = (w) => {
  if (WORDS.has(w)) return WORDS.get(w);
  // plurals and word starts: "tomatoes" → tomato, "strawberries" → strawberr
  for (const [k, a] of WORDS) if (k.length >= 4 && w.startsWith(k)) return a;
  const single = w.replace(/(ies)$/, 'y').replace(/(es|s)$/, '');
  return WORDS.get(single) || null;
};

/** Which aisle an item is in (best guess; you can change it). The last word decides: "tortilla chips" are snacks. */
export function aisleOf(name) {
  const n = String(name).toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
  for (const [p, a] of PHRASES) if (new RegExp(`${p}s?$`).test(n)) return a;
  const words = n.split(' ');
  for (let i = words.length - 1; i >= 0; i--) { const a = aisleOfWord(words[i]); if (a) return a; }
  return 'Other';
}

const UNITS = 'lbs?|pounds?|oz|ounces?|kg|g|grams?|gallons?|gal|quarts?|qt|liters?|l|dozen|doz|packs?|pkgs?|bags?|boxes?|cans?|bottles?|jars?|loaves|loaf|bunch(?:es)?|cartons?|heads?|cases?|rolls?|count|ct|x';
const WORD_NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, couple: 2, few: 3 };

/** "2 lbs chicken breast" → { name: 'chicken breast', qty: '2 lbs' }; "a dozen eggs" → { name: 'eggs', qty: '1 dozen' } */
export function parseItem(text) {
  let t = String(text).trim().replace(/^(?:and|plus|also|some)\s+/i, '').replace(/[.!?]+$/, '').trim();
  let qty = '';
  const m = t.match(new RegExp(`^(\\d+(?:[./]\\d+)?|${Object.keys(WORD_NUM).join('|')})\\s*(${UNITS})?\\b\\.?\\s*(?:of\\s+)?(.+)$`, 'i'));
  if (m && m[3]) {
    const n = WORD_NUM[m[1].toLowerCase()] ?? m[1];
    const unit = m[2] ? m[2].toLowerCase() : '';
    // "a banana" → no quantity worth showing; "a dozen eggs" → "1 dozen"
    if (unit || String(n) !== '1' || !/^(a|an)$/i.test(m[1])) qty = `${n}${unit ? ` ${unit}` : ''}`;
    t = m[3];
  }
  t = t.replace(/\s+/g, ' ').trim();
  return { name: t.charAt(0).toUpperCase() + t.slice(1), qty: qty === '1' ? '' : qty };
}

/** "add milk, eggs and 2 lbs chicken to the list" → [{ name, qty }, …]   (null if it isn't an "add" message) */
export function parseAdd(text) {
  const t = String(text).trim();
  const m = t.match(/^(?:please\s+)?(?:add|put|we need|i need|need|get|buy|grab|pick up)\s+(.+?)(?:\s+(?:to|on)\s+(?:the|my|our)\s+(?:grocery\s+|shopping\s+)?list)?[.!]?$/i)
    || t.match(/^(.+?)\s+(?:to|on)\s+(?:the|my|our)\s+(?:grocery\s+|shopping\s+)?list[.!]?$/i);
  if (!m) return null;
  return splitItems(m[1]);
}
export const splitItems = (s) => String(s).split(/\s*(?:,|;|\n|\band\b|&|\+)\s*/i).map((x) => x.trim()).filter((x) => x.replace(/[^a-z]/gi, '').length > 1).map(parseItem);

/** "remove milk and eggs (from the list)" → ['milk', 'eggs'] (null if not a remove message) */
export function parseRemove(text) {
  const m = String(text).trim().match(/^(?:please\s+)?(?:remove|delete|take off|cross off|scratch)\s+(.+?)(?:\s+(?:from|off)\s+(?:the|my|our)\s+(?:grocery\s+)?list)?[.!]?$/i);
  return m ? m[1].split(/\s*(?:,|;|\band\b|&)\s*/i).map((x) => x.trim().toLowerCase()).filter(Boolean) : null;
}

/** Messages asking about deals, sales, coupons or prices */
export const isDealQuestion = (text) => /\b(deals?|coupons?|sales?|on sale|prices?|cheap(?:er|est)?|discount|save|savings|cost)\b/i.test(text);

/** Search an item at stores (no key needed). */
export const storeSearches = (item) => {
  const q = encodeURIComponent(item);
  return [
    ['Walmart', `https://www.walmart.com/search?q=${q}`],
    ['Kroger', `https://www.kroger.com/search?query=${q}`],
    ['Target', `https://www.target.com/s?searchTerm=${q}`],
    ['Instacart', `https://www.instacart.com/store/s?k=${q}`],
    ['Coupons', `https://www.google.com/search?q=${encodeURIComponent(`${item} coupon`)}`],
  ];
};

/** Where to clip digital coupons (these sites are in Maya's Site tabs too). */
export const COUPON_PAGES = [
  ['Kroger digital coupons', 'https://www.kroger.com/savings/cl/coupons/'],
  ['Safeway for U', 'https://www.safeway.com/foru/coupons-deals.html'],
  ['Target Circle deals', 'https://www.target.com/circle'],
  ['Walmart deals', 'https://www.walmart.com/shop/deals'],
  ['Ibotta', 'https://ibotta.com/'],
  ['Coupons.com', 'https://www.coupons.com/'],
  ['Flipp weekly ads', 'https://flipp.com/'],
];
