import type { TranslationDictionary } from '../../types';

export const sectors: NonNullable<TranslationDictionary['sectors']> = {
  legend: 'Business type',
  empty: 'No sectors are available right now.',
  suggestion: {
    title: 'Suggestion for your sector: {{sector}}',
    apply: 'Apply suggestion',
    confirmTitle: 'Apply the sector suggestion',
    confirmAction: 'Apply',
    cancel: 'Cancel',
    botSummary: 'Suggested tone: {{tone}}, with a welcome message. It is applied to the draft; you can change it before saving.',
    botConfirm: 'The bot tone will change to "{{tone}}" and the welcome message will be replaced in the draft. You can change them before saving.',
    storeSummary: 'Suggested structure: {{layout}}. It is applied to the draft; it is not published until you decide.',
    demoSummary: 'Example: friendly tone and "Visual mosaic" structure. It is applied to the draft.',
    demoConfirmMessage: 'The current value will be replaced with the suggested one. You can change it later.',
  },
  apparel: { name: 'Clothing and accessories', description: 'Garments, footwear and accessories.', botWelcome: "Hi! I'm the store assistant. I can help you find clothing and accessories from the catalog. What are you looking for today?" },
  food: { name: 'Food and drinks', description: 'Restaurants, bakeries and daily specials.', botWelcome: "Hi! I'm the business assistant. I can show you the products available in the catalog. What are you craving?" },
  beauty_health: { name: 'Beauty and health', description: 'Cosmetics, personal care and wellness.', botWelcome: "Hi! I'm the business assistant. I can help you explore the catalog products for your personal care. How can I help?" },
  services: { name: 'Appointment-based services', description: 'Service by appointment or booked slot.', botWelcome: "Hi! I'm the business assistant. I can tell you about the services in the catalog. Which one interests you?" },
  tech_home: { name: 'Tech and home', description: 'Electronics, furniture and home goods.', botWelcome: "Hi! I'm the store assistant. I can help you compare the catalog products. What do you need?" },
  other: { name: 'Other', description: 'Another type of business; you start with the basic setup.' },
};
