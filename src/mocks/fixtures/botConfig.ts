export const botConfigFixture = {
  botName: 'Asistente SalesPilot',
  welcomeMessage: '¡Hola! Bienvenido a nuestra tienda de WhatsApp.',
  autoHandoffEnabled: true,
  tone: 'cercano' as const,
  outsideHoursMessage: 'Nuestro horario de atención es de lunes a viernes de 8am a 6pm.',
  shippingPolicy: 'Envío gratis por compras superiores a $150.000 en todo Colombia.',
  returnPolicy: '30 días para cambios y devoluciones según ley de retracto.',
  handoffTriggers: ['humano', 'asesor', 'persona', 'ayuda'],
  quickReplies: [
    { id: 'qr_1', shortcut: '/catalogo', text: 'Quiero ver el catálogo de productos.' },
    { id: 'qr_2', shortcut: '/pedido', text: '¿Cómo va mi pedido?' },
  ],
};
