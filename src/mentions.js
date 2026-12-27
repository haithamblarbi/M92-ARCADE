export const at = id => `<@${id}>`;
export const tags = ids => ids.map(at).join(' ');
