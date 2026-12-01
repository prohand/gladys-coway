// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`): `purifier_status`.
//
// The essentials of one purifier on a card: live tiles bound to its features
// (PM2.5, PM10, filters), the air quality grade, mode and connection, and
// shortcut buttons (power, auto and night modes). The `device`
// setting picks the purifier; without it, the first purifier of the account.
//
// The content is declarative (no HTML): the core renders it with its theme
// and picks the language of each `{ en, fr, de, es }` text.
// -----------------------------------------------------------------------------

import {
  createLogger,
  WIDGET_BUTTON_STYLES,
  WIDGET_COLORS,
} from '@gladysassistant/integration-sdk';
import { FEATURE, featureExternalId } from './devices/index.js';
import { FEATURES } from './devices/purifier.js';
import { GRADE_TEXTS, MODE_TEXTS } from './messages.js';

const logger = createLogger({ name: 'widgets' });

export const PURIFIER_WIDGET = 'purifier_status';

// One action key per mode button: the core refuses two buttons sharing a key.
const MODE_ACTION_PREFIX = 'mode_';

// The core renders at most 8 components: a heading, 3 tiles, the status list
// and 3 buttons fill the card exactly.
const MAX_TILES = 3;

const GRADE_COLORS = {
  good: WIDGET_COLORS.SUCCESS,
  moderate: WIDGET_COLORS.WARNING,
  unhealthy: WIDGET_COLORS.DANGER,
  very_unhealthy: WIDGET_COLORS.DANGER,
};

const TEXT = {
  noPurifier: {
    en: 'No Coway purifier yet: check the integration configuration.',
    fr: 'Aucun purificateur Coway pour l’instant : vérifiez la configuration de l’intégration.',
    de: 'Noch kein Coway-Luftreiniger: Prüfen Sie die Konfiguration der Integration.',
    es: 'Aún no hay purificador Coway: revise la configuración de la integración.',
  },
  airQuality: {
    en: 'Air quality',
    fr: 'Qualité de l’air',
    de: 'Luftqualität',
    es: 'Calidad del aire',
  },
  mode: { en: 'Mode', fr: 'Mode', de: 'Modus', es: 'Modo' },
  speed: { en: 'Fan speed', fr: 'Vitesse', de: 'Lüfterstufe', es: 'Velocidad' },
  connection: { en: 'Connection', fr: 'Connexion', de: 'Verbindung', es: 'Conexión' },
  online: { en: 'Online', fr: 'En ligne', de: 'Online', es: 'En línea' },
  offline: { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Sin conexión' },
  off: { en: 'Off', fr: 'Arrêté', de: 'Aus', es: 'Apagado' },
  turnOn: { en: 'Turn on', fr: 'Allumer', de: 'Einschalten', es: 'Encender' },
  turnOff: { en: 'Turn off', fr: 'Éteindre', de: 'Ausschalten', es: 'Apagar' },
  filters: {
    en: 'Most worn filter',
    fr: 'Filtre le plus usé',
    de: 'Abgenutztester Filter',
    es: 'Filtro más gastado',
  },
};

// Live tiles, in order of importance: the first MAX_TILES the purifier has.
const TILES = [
  {
    key: FEATURE.PM25,
    icon: 'wind',
    label: { en: 'PM2.5', fr: 'PM2.5', de: 'PM2.5', es: 'PM2.5' },
  },
  { key: FEATURE.PM10, icon: 'wind', label: { en: 'PM10', fr: 'PM10', de: 'PM10', es: 'PM10' } },
  { key: FEATURE.CO2, icon: 'cloud', label: { en: 'CO2', fr: 'CO2', de: 'CO2', es: 'CO2' } },
  {
    key: FEATURE.MAX2_FILTER,
    icon: 'filter',
    label: { en: 'MAX2 filter', fr: 'Filtre MAX2', de: 'MAX2-Filter', es: 'Filtro MAX2' },
  },
  {
    key: FEATURE.PRE_FILTER,
    icon: 'filter',
    label: { en: 'Pre-filter', fr: 'Préfiltre', de: 'Vorfilter', es: 'Prefiltro' },
  },
  {
    key: FEATURE.ODOR_FILTER,
    icon: 'filter',
    label: { en: 'Odor filter', fr: 'Filtre odeurs', de: 'Geruchsfilter', es: 'Filtro olores' },
  },
];

const FEATURE_BY_KEY = new Map(FEATURES.map((feature) => [feature.key, feature]));

function modeButton(purifier, mode) {
  return {
    type: 'button',
    label: MODE_TEXTS[mode],
    icon: mode === 'night' ? 'moon' : 'refresh-cw',
    style: purifier.mode === mode ? WIDGET_BUTTON_STYLES.PRIMARY : WIDGET_BUTTON_STYLES.SECONDARY,
    action: { key: `${MODE_ACTION_PREFIX}${mode}`, params: { serial: purifier.serial } },
  };
}

function buildContent(gladys, purifier, alertThreshold) {
  const components = [{ type: 'text', variant: 'heading', text: purifier.name.slice(0, 40) }];

  const tiles = TILES.filter((tile) => FEATURE_BY_KEY.get(tile.key).available(purifier));
  for (const tile of tiles.slice(0, MAX_TILES)) {
    components.push({
      type: 'value',
      label: tile.label,
      icon: tile.icon,
      device_feature: featureExternalId(gladys, purifier, tile.key),
    });
  }

  const items = [];
  if (purifier.grade) {
    items.push({
      label: TEXT.airQuality,
      icon: 'activity',
      value: GRADE_TEXTS[purifier.grade],
      color: GRADE_COLORS[purifier.grade],
    });
  }
  items.push({
    label: TEXT.mode,
    icon: 'sliders',
    value: purifier.power === false ? TEXT.off : (MODE_TEXTS[purifier.mode] ?? '-'),
    color: purifier.power === false ? WIDGET_COLORS.NEUTRAL : WIDGET_COLORS.PRIMARY,
  });
  if (purifier.fanSpeed !== null && purifier.power !== false) {
    items.push({
      label: TEXT.speed,
      icon: 'wind',
      value: `${purifier.fanSpeed} / 3`,
      color: WIDGET_COLORS.NEUTRAL,
    });
  }
  const filterLives = Object.values(purifier.filters);
  if (filterLives.length > 0) {
    const lowest = Math.min(...filterLives);
    items.push({
      label: TEXT.filters,
      icon: 'filter',
      value: `${lowest} %`,
      color:
        lowest <= alertThreshold
          ? WIDGET_COLORS.DANGER
          : lowest <= 2 * alertThreshold
            ? WIDGET_COLORS.WARNING
            : WIDGET_COLORS.SUCCESS,
    });
  }
  items.push({
    label: TEXT.connection,
    icon: 'wifi',
    value: purifier.online === false ? TEXT.offline : TEXT.online,
    color: purifier.online === false ? WIDGET_COLORS.DANGER : WIDGET_COLORS.SUCCESS,
  });
  components.push({ type: 'status', items });

  if (purifier.power !== null) {
    components.push({
      type: 'button',
      label: purifier.power ? TEXT.turnOff : TEXT.turnOn,
      icon: 'power',
      style: purifier.power ? WIDGET_BUTTON_STYLES.DANGER : WIDGET_BUTTON_STYLES.PRIMARY,
      device_feature: featureExternalId(gladys, purifier, FEATURE.POWER),
      value: purifier.power ? 0 : 1,
    });
  }
  if (purifier.mode !== null) {
    components.push(modeButton(purifier, 'auto'), modeButton(purifier, 'night'));
  }
  return components;
}

export const WIDGETS = {
  [PURIFIER_WIDGET]: {
    async get(service, { settings = {} }) {
      logger.debug(`onWidgetGet <- ${PURIFIER_WIDGET}`);
      const purifiers = service.getPurifiers();
      const purifier =
        (settings.device && service.findPurifier(settings.device)) ?? purifiers[0] ?? null;
      if (!purifier) {
        return {
          ttl_seconds: 60,
          components: [{ type: 'text', variant: 'body', text: TEXT.noPurifier }],
        };
      }
      return {
        // The live tiles follow the states by themselves; the computed rows
        // are nudged after every refresh and command (requestWidgetRefresh).
        ttl_seconds: Math.max(60, service.config?.poll_frequency ?? 120),
        components: buildContent(
          service.gladys,
          purifier,
          service.config?.filter_alert_threshold ?? 10,
        ),
      };
    },

    async action(service, { actionKey, params = {} }) {
      logger.info(`onWidgetAction <- ${PURIFIER_WIDGET}.${actionKey}`);
      if (actionKey.startsWith(MODE_ACTION_PREFIX)) {
        const mode = actionKey.slice(MODE_ACTION_PREFIX.length);
        const purifier = service.getPurifiers().find((p) => p.serial === params.serial);
        if (!purifier) {
          throw new Error('Unknown Coway purifier');
        }
        if (purifier.power === false) {
          await service.command(purifier, FEATURE.POWER, 1);
        }
        const updated = await service.command(
          service.getPurifiers().find((p) => p.serial === params.serial),
          FEATURE.MODE,
          mode,
        );
        return MODE_TEXTS[updated.mode];
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

export const WIDGET_KEYS = Object.keys(WIDGETS);
