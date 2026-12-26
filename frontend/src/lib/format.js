export const CATEGORIES = [
  { value: 'cooked', label: 'Cooked meals', blurb: 'Freshly prepared dishes' },
  { value: 'bakery', label: 'Bakery', blurb: 'Bread, buns and pastries' },
  { value: 'packaged', label: 'Packaged', blurb: 'Sealed and shelf-stable' },
  { value: 'produce', label: 'Produce', blurb: 'Fruit and vegetables' },
  { value: 'snacks', label: 'Snacks', blurb: 'Light bites and treats' },
  { value: 'other', label: 'Other', blurb: 'Anything else nourishing' },
];

export const DIETARY = [
  'Vegetarian',
  'Vegan',
  'Non-vegetarian',
  'Contains dairy',
  'Gluten-free',
  'Nut-free',
];

export const STORAGE = [
  'Room temperature',
  'Refrigerated',
  'Frozen',
  'Hot holding',
];

export const PROVIDER_TYPES = [
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'bakery', label: 'Bakery' },
  { value: 'hotel', label: 'Hotel' },
  { value: 'cafe', label: 'Cafe' },
  { value: 'grocery_store', label: 'Grocery store' },
  { value: 'canteen', label: 'Canteen' },
  { value: 'caterer', label: 'Caterer' },
  { value: 'community_kitchen', label: 'Community kitchen' },
  { value: 'event_organizer', label: 'Event organizer' },
  { value: 'individual', label: 'Individual' },
  { value: 'other', label: 'Other' },
];

export function providerTypeLabel(value) {
  if (!value) return 'Food provider';
  const normalized = String(value).trim().toLowerCase();
  const found = PROVIDER_TYPES.find((p) => p.value === normalized);
  return found ? found.label : String(value);
}

export const URGENCY = {
  normal: {
    label: 'Normal',
    short: 'Normal',
    desc: 'Can be collected within the listing window.',
  },
  high: {
    label: 'High',
    short: 'High',
    desc: 'Needed today for a scheduled meal service.',
  },
  critical: {
    label: 'Critical',
    short: 'Critical',
    desc: 'Needed urgently. Our community is waiting now.',
  },
};

export const REQUEST_STATUS = {
  pending: 'Awaiting decision',
  accepted: 'Accepted',
  partially_accepted: 'Partly accepted',
  rejected: 'Declined',
  cancelled: 'Cancelled',
  expired: 'Expired',
  completed: 'Completed',
};

export function categoryLabel(value) {
  const found = CATEGORIES.find((c) => c.value === value);
  return found ? found.label : 'Food';
}

export function categoryBlurb(value) {
  const found = CATEGORIES.find((c) => c.value === value);
  return found ? found.blurb : '';
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function toDate(ts) {
  if (ts instanceof Date) return ts;
  if (!ts) return null;
  return new Date(ts * 1000);
}

export function fmtNumber(value) {
  return new Intl.NumberFormat().format(value || 0);
}

export function fmtDate(ts) {
  const date = toDate(ts);
  if (!date) return '—';
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

export function fmtShortDate(ts) {
  const date = toDate(ts);
  if (!date) return '—';
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`;
}

export function fmtDateTime(ts) {
  const date = toDate(ts);
  if (!date) return '—';
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}, ${time}`;
}

export function fmtTime(ts) {
  const date = toDate(ts);
  if (!date) return '—';
  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function monthLabel(ts) {
  const date = toDate(ts);
  if (!date) return '—';
  return date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function weekLabel(ts) {
  const date = toDate(ts);
  if (!date) return '';
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`;
}

export function timeAgo(ts) {
  const date = toDate(ts);
  if (!date) return '';
  const seconds = Math.max(0, Math.floor(Date.now() / 1000 - ts));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return fmtShortDate(ts);
}

export function countdown(deadlineAt) {
  const seconds = deadlineAt - Math.floor(Date.now() / 1000);
  if (seconds <= 0) return { text: 'Deadline passed', tone: 'stale', expired: true };
  if (seconds < 3600) {
    const mins = Math.max(1, Math.floor(seconds / 60));
    return { text: `${mins} min left`, tone: 'danger', expired: false };
  }
  if (seconds < 3 * 3600) {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    return { text: `${hours}h ${mins}m left`, tone: 'warning', expired: false };
  }
  const hours = Math.round(seconds / 3600);
  return { text: `${hours}h left`, tone: '', expired: false };
}

export function toLocalInput(ts) {
  const date = toDate(ts) || new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function fromLocalInput(value) {
  if (!value) return 0;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 0;
  return Math.floor(date.getTime() / 1000);
}

export function dateInputValue(ts) {
  const date = toDate(ts);
  if (!date) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function startOfDayInput(value) {
  if (!value) return 0;
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return 0;
  return Math.floor(date.getTime() / 1000);
}

export function endOfDayInput(value) {
  if (!value) return 0;
  const date = new Date(`${value}T23:59:59`);
  if (Number.isNaN(date.getTime())) return 0;
  return Math.floor(date.getTime() / 1000);
}

export function initials(name) {
  if (!name) return 'MC';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');
}

export function plural(count, singular, pluralWord) {
  return `${fmtNumber(count)} ${count === 1 ? singular : pluralWord || `${singular}s`}`;
}

export function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function displayStatusLabel(status) {
  const labels = {
    available: 'Available',
    expiring: 'Expiring soon',
    fully_reserved: 'Fully reserved',
    exhausted: 'Fully claimed',
    completed: 'Completed',
    expired: 'Expired',
    cancelled: 'Cancelled',
  };
  return labels[status] || 'Available';
}

export function isRequestable(donation) {
  return (
    donation &&
    donation.displayStatus !== 'completed' &&
    donation.availableQty > 0 &&
    donation.deadlineAt > Math.floor(Date.now() / 1000)
  );
}

const COLLECTION_PREF_LABELS = {
  immediate: 'Within 30 mins (urgent pickup)',
  before_deadline: 'Right before expiry deadline',
  call_now: 'On the way — call to confirm',
  within_2h: 'Within the next 1–2 hours',
  today: 'I can collect today',
  tomorrow: 'Tomorrow morning works best',
  flexible: 'Flexible — call to arrange',
};

export function collectionPrefOptions(deadlineAt) {
  const nowSec = Math.floor(Date.now() / 1000);
  const hoursLeft = deadlineAt ? (deadlineAt - nowSec) / 3600 : 24;
  const tomorrowMorning = new Date();
  tomorrowMorning.setDate(tomorrowMorning.getDate() + 1);
  tomorrowMorning.setHours(6, 0, 0, 0);
  const allowsTomorrow = deadlineAt
    ? deadlineAt * 1000 >= tomorrowMorning.getTime()
    : hoursLeft > 12;

  if (hoursLeft <= 1.5) {
    return [
      { value: 'immediate', label: COLLECTION_PREF_LABELS.immediate },
      { value: 'before_deadline', label: COLLECTION_PREF_LABELS.before_deadline },
      { value: 'call_now', label: COLLECTION_PREF_LABELS.call_now },
    ];
  }
  if (!allowsTomorrow) {
    return [
      { value: 'within_2h', label: COLLECTION_PREF_LABELS.within_2h },
      { value: 'today', label: 'Later today before deadline' },
      { value: 'flexible', label: 'Flexible today — call to arrange' },
    ];
  }
  return [
    { value: 'today', label: COLLECTION_PREF_LABELS.today },
    { value: 'tomorrow', label: COLLECTION_PREF_LABELS.tomorrow },
    { value: 'flexible', label: COLLECTION_PREF_LABELS.flexible },
  ];
}

export function collectionPrefLabel(value) {
  if (!value) return '';
  return COLLECTION_PREF_LABELS[value] || value;
}
