const RESERVED_WORDS = [
  'admin',
  'administrator',
  'bot',
  'chatjar',
  'guest',
  'mod',
  'moderator',
  'official',
  'root',
  'staff',
  'support',
  'system',
];

export function isReservedUsername(username: string): boolean {
  return username.split(/[_\d]+/).some((word) => RESERVED_WORDS.includes(word));
}
