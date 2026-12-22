import * as migration_20261211_232556_initial from './20261211_232556_initial';
import * as migration_20261212_031146_storage_fields from './20261212_031146_storage_fields';
import * as migration_20261213_230814_star_pictures from './20261213_230814_star_pictures';
import * as migration_20261214_170436_signup_search from './20261214_170436_signup_search';
import * as migration_20261214_170901_update_email_default from './20261214_170901_update_email_default';
import * as migration_20261220_184156_camp_hours_calendar from './20261220_184156_camp_hours_calendar';
import * as migration_20261220_191800_sponsors from './20261220_191800_sponsors';
import * as migration_20261220_194336_paper_sign_in from './20261220_194336_paper_sign_in';
import * as migration_20261221_223729_refunds from './20261221_223729_refunds';
import * as migration_20261221_225947_star_profiles from './20261221_225947_star_profiles';
import * as migration_20261222_020201_family_orders from './20261222_020201_family_orders';
import * as migration_20261222_211026_new_dances from './20261222_211026_new_dances';

export const migrations = [
  {
    up: migration_20261211_232556_initial.up,
    down: migration_20261211_232556_initial.down,
    name: '20261211_232556_initial',
  },
  {
    up: migration_20261212_031146_storage_fields.up,
    down: migration_20261212_031146_storage_fields.down,
    name: '20261212_031146_storage_fields',
  },
  {
    up: migration_20261213_230814_star_pictures.up,
    down: migration_20261213_230814_star_pictures.down,
    name: '20261213_230814_star_pictures',
  },
  {
    up: migration_20261214_170436_signup_search.up,
    down: migration_20261214_170436_signup_search.down,
    name: '20261214_170436_signup_search',
  },
  {
    up: migration_20261214_170901_update_email_default.up,
    down: migration_20261214_170901_update_email_default.down,
    name: '20261214_170901_update_email_default',
  },
  {
    up: migration_20261220_184156_camp_hours_calendar.up,
    down: migration_20261220_184156_camp_hours_calendar.down,
    name: '20261220_184156_camp_hours_calendar',
  },
  {
    up: migration_20261220_191800_sponsors.up,
    down: migration_20261220_191800_sponsors.down,
    name: '20261220_191800_sponsors',
  },
  {
    up: migration_20261220_194336_paper_sign_in.up,
    down: migration_20261220_194336_paper_sign_in.down,
    name: '20261220_194336_paper_sign_in',
  },
  {
    up: migration_20261221_223729_refunds.up,
    down: migration_20261221_223729_refunds.down,
    name: '20261221_223729_refunds',
  },
  {
    up: migration_20261221_225947_star_profiles.up,
    down: migration_20261221_225947_star_profiles.down,
    name: '20261221_225947_star_profiles',
  },
  {
    up: migration_20261222_020201_family_orders.up,
    down: migration_20261222_020201_family_orders.down,
    name: '20261222_020201_family_orders',
  },
  {
    up: migration_20261222_211026_new_dances.up,
    down: migration_20261222_211026_new_dances.down,
    name: '20261222_211026_new_dances'
  },
];
