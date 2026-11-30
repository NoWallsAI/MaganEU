// Multi-tenant table name helper.
//
// Egy Supabase projekt két komplett tenant-szettet hoszt:
//   own_*     → Own IOE (élesben futó)
//   fitcall_* → Fitcall IOE (demo, Mark meeting)
//
// A `VITE_TABLE_PREFIX` env-változó dönti el, melyik csoportot használja a webapp.
// Üres / undefined esetén (pl. fejlesztés közben) nincs prefix — a táblanév változatlan.

const PREFIX = import.meta.env.VITE_TABLE_PREFIX ?? ''

export const TABLE_PREFIX = PREFIX

export function t(name) {
  return `${PREFIX}${name}`
}
