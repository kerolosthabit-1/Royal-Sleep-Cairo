const SITE_CONFIG = window.SITE_CONFIG || {};
const PRODUCTS = [
  { id: "t1", name: "مرتبة اختبار", category: "connected", categoryLabel: "سوست متصلة", tagline: "وصف قصير", price: 1000, sizes: [{label:"100 × 195", price:1000},{label:"120 × 195", price:1200}], badge: "",
    image: "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?q=80&w=1000&auto=format&fit=crop",
    gallery: [
      {type:"image", url:"https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?q=80&w=1000&auto=format&fit=crop"},
      {type:"image", url:"https://images.unsplash.com/photo-1631049307264-da0ec9d70304?q=80&w=1000&auto=format&fit=crop"},
      {type:"video", url:"https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4"}
    ],
    type: "mattress" }
];
if (typeof window !== 'undefined') { window.SITE_CONFIG = SITE_CONFIG; window.PRODUCTS = PRODUCTS; }
