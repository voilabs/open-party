/** The five parts of a room: each has its own character, colour and page (/features/<id>). */
export const CATS = [
  { id: 'watch', key: 'Watch', who: 1, field: 'sky' },
  { id: 'drive', key: 'Drive', who: 3, field: 'sun' },
  { id: 'decide', key: 'Decide', who: 4, field: 'leaf' },
  { id: 'talk', key: 'Talk', who: 2, field: 'rose' },
  { id: 'door', key: 'Door', who: 5, field: 'lilac' },
] as const;
