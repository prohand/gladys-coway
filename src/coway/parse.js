// -----------------------------------------------------------------------------
// Pure parsing helpers of the Coway client: the sign-in pages (HTML) and the
// purifier payloads (JSON) turned into one normalized purifier object. No
// network here, so every branch is unit-tested with recorded payloads.
// -----------------------------------------------------------------------------

import { AIR_QUALITY_GRADES, COMMAND_CODES, MODE_VALUES } from './constants.js';

const HTML_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'" };

function decodeHtml(text) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (m, dec) => (dec === '39' ? "'" : String.fromCodePoint(Number(dec))))
    .replace(/&([a-z]+);/gi, (m, name) => HTML_ENTITIES[name.toLowerCase()] ?? m);
}

function attribute(tag, name) {
  const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i'));
  if (!match) {
    return undefined;
  }
  return decodeHtml(match[2] ?? match[3]);
}

/**
 * Action URL of the `<form id="...">` of a Keycloak page, or undefined.
 */
export function findFormAction(html, formId) {
  for (const [tag] of String(html).matchAll(/<form\b[^>]*>/gi)) {
    if (attribute(tag, 'id') === formId) {
      return attribute(tag, 'action') || undefined;
    }
  }
  return undefined;
}

export function pageTitle(html) {
  const match = String(html).match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? decodeHtml(match[1]).trim() : undefined;
}

export function hasInvalidCredentialsMessage(html) {
  return /class=["'][^"']*member_error_msg[^"']*["'][^>]*>\s*Your ID or password is incorrect\./i.test(
    String(html),
  );
}

function toInt(value) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? Math.trunc(number) : null;
}

function toOnline(value) {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value === 'string') {
    return ['online', 'true', '1', 'y'].includes(value.toLowerCase());
  }
  return Boolean(value);
}

function filtersFromSupplies(supplies) {
  const filters = {};
  for (const supply of Array.isArray(supplies) ? supplies : []) {
    const name = String(supply.supplyNm ?? '').toLowerCase();
    const remaining = toInt(supply.filterRemain);
    if (remaining === null) {
      continue;
    }
    if (name === 'pre-filter' || name === 'pre filter') {
      filters.pre = remaining;
    } else if (name === 'max2 filter' || name === 'max2') {
      filters.max2 = remaining;
    } else if (['deodor filter', 'odor filter', 'deodorization filter'].includes(name)) {
      filters.odor = remaining;
    }
  }
  return filters;
}

function filtersFromAirHome(filterList) {
  const filters = {};
  for (const filter of Array.isArray(filterList) ? filterList : []) {
    const name = String(filter.filterName ?? '').toLowerCase();
    const remaining = toInt(filter.filterPer);
    if (remaining === null) {
      continue;
    }
    if (name.includes('프리필터') || name.includes('pre')) {
      filters.pre = remaining;
    } else if (name.includes('max2')) {
      filters.max2 = remaining;
    } else if (['탈취', 'odor'].some((keyword) => name.includes(keyword))) {
      filters.odor = remaining;
    }
  }
  return filters;
}

/**
 * Name of the operating mode from the MODE attribute: `auto`, `night`,
 * `eco`, `rapid`, or `manual` (a fan speed chosen by hand).
 */
export function modeName(modeValue) {
  const entry = Object.entries(MODE_VALUES).find(([, value]) => value === modeValue);
  return entry ? entry[0] : 'manual';
}

/**
 * Modes a model accepts, as the Home Assistant integration offers them: eco
 * only exists on the AIRMEGA AP-1512HHS, rapid on the AIRMEGA 250S. A mode
 * the purifier currently reports is always offered.
 */
export function supportedModes(model, currentMode) {
  const modes = ['auto', 'night'];
  if (/1512/.test(model)) {
    modes.push('eco');
  }
  if (/250/.test(model)) {
    modes.push('rapid');
  }
  if (currentMode && currentMode !== 'manual' && !modes.includes(currentMode)) {
    modes.push(currentMode);
  }
  return modes;
}

/**
 * The AIRMEGA 250S and Icon S have several light modes, where `0` means on and
 * `2` off; the other models use `2` for on and `0` for off.
 */
export function hasMultiModeLight(model) {
  return /250|icon/i.test(model);
}

/**
 * Build the normalized purifier object from the raw payloads of one device:
 * `device` (place device list, enriched with the IoT inventory), `control`
 * (IoT control status), `air` (IoT air home) and `supplies` (filter list,
 * optional).
 */
export function parsePurifier({ device, control = {}, air = {}, supplies }) {
  const rawStatus = control.controlStatus ?? {};
  const status = {};
  for (const [code, value] of Object.entries(rawStatus)) {
    const number = toInt(value);
    if (number !== null) {
      status[code] = number;
    }
  }
  const power = status[COMMAND_CODES.POWER];
  const iaq = air.IAQ ?? {};
  const model = String(
    device.prodNameFull || device.prodName || device.productModel || device.dvcModel || '',
  );
  const modeValue = status[COMMAND_CODES.MODE] ?? null;
  const grade = toInt(air.prodStatus?.dustPollution);
  const supplyFilters = filtersFromSupplies(supplies);
  const filters =
    Object.keys(supplyFilters).length > 0 ? supplyFilters : filtersFromAirHome(air.filterList);

  return {
    serial: String(device.deviceSerial || device.barcode),
    placeId: device.placeId === undefined ? undefined : String(device.placeId),
    name: device.dvcNick || model || 'Coway purifier',
    model,
    online: toOnline(control.netStatus ?? air.netStatus),
    power: power === undefined ? null : power === 1,
    mode: modeValue === null ? null : modeName(modeValue),
    fanSpeed: status[COMMAND_CODES.FAN_SPEED] ?? null,
    light: status[COMMAND_CODES.LIGHT] ?? null,
    buttonLock: status[COMMAND_CODES.BUTTON_LOCK] ?? null,
    timerRemaining: toInt(rawStatus.offTimer) ?? status[COMMAND_CODES.TIMER] ?? null,
    smartSensitivity: status[COMMAND_CODES.SMART_SENSITIVITY] ?? null,
    pm25: toInt(iaq.dustpm25),
    pm10: toInt(iaq.dustpm10),
    co2: toInt(iaq.co2),
    voc: toInt(iaq.vocs),
    aqi: toInt(iaq.inairquality),
    grade: AIR_QUALITY_GRADES[grade] ?? null,
    filters,
    // Query parameters the IoT endpoints expect for this device.
    iot: {
      brand: device.dvcBrandCd ?? '',
      type: device.dvcTypeCd ?? '',
      productName: device.prodName ?? '',
      orderNo: device.ordNo ?? '',
      sellType: device.sellTypeCd ?? '',
      admdong: device.admdongCd ?? '',
      station: device.stationCd ?? '',
      selfManage: device.selfManageYn ?? 'N',
      mqtt:
        device.comType === 'WIFI' || (device.wifiType !== undefined && device.wifiType !== null),
    },
  };
}
