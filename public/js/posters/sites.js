// Where the poster is going. Each site gets the picture shape it shows best, and every poster is laid out to fill it.

export const SHAPES = {
  post: { w: 1080, h: 1350 }, // 4:5, the tallest picture a feed shows whole
  pin: { w: 1080, h: 1620 }, // 2:3
  story: { w: 1080, h: 1920 }, // 9:16, the whole phone
};

export const SITES = [
  { id: 'instagram', name: 'Instagram', shape: 'post' },
  { id: 'story', name: 'Instagram Story', short: 'IG Story', shape: 'story' },
  { id: 'facebook', name: 'Facebook', shape: 'post' },
  { id: 'twitter', name: 'Twitter (X)', short: 'Twitter', shape: 'post' },
  { id: 'threads', name: 'Threads', shape: 'post' },
  { id: 'tiktok', name: 'TikTok', shape: 'story' },
  { id: 'snapchat', name: 'Snapchat', shape: 'story' },
  { id: 'pinterest', name: 'Pinterest', shape: 'pin' },
  { id: 'linkedin', name: 'LinkedIn', shape: 'post' },
];
