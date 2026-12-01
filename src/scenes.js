// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`).
//
// Operations a scene author places in a scene, with parameters and scalar
// outputs readable by the following actions ({{...}} variables):
//   - refresh_purifiers   read every purifier from the Coway cloud now;
//   - get_air_quality     the latest air quality of one purifier;
//   - get_filter_status   the remaining life of the filters of one purifier;
//   - set_mode            switch a purifier to auto, night, eco, rapid or manual;
//   - set_off_timer       switch a purifier off after 1, 2, 4 or 8 hours.
//
// `fields` arrive RESOLVED by the core; a `"source": "devices"` field is the
// chosen device external_id. Throwing fails this action only. These actions
// never fire a scene event: a scene bound to it would loop.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { FEATURE } from './devices/index.js';

const logger = createLogger({ name: 'scenes' });

// Drop the unknown values: an output is a scalar or absent.
function compact(outputs) {
  return Object.fromEntries(
    Object.entries(outputs).filter(([, value]) => value !== null && value !== undefined),
  );
}

async function purifierOf(service, externalId) {
  let purifier = service.findPurifier(externalId);
  if (!purifier) {
    await service.refresh();
    purifier = service.findPurifier(externalId);
  }
  if (!purifier) {
    throw new Error(`Unknown Coway purifier ${externalId}`);
  }
  return purifier;
}

export const SCENE_ACTIONS = {
  async refresh_purifiers(service) {
    logger.info('Scene action refresh_purifiers');
    const purifiers = await service.refresh();
    return {
      purifiers: purifiers.length,
      online: purifiers.filter((purifier) => purifier.online !== false).length,
    };
  },

  async get_air_quality(service, { fields }) {
    const purifier = await purifierOf(service, fields.device);
    return compact({
      grade: purifier.grade,
      pm25: purifier.pm25,
      pm10: purifier.pm10,
      co2: purifier.co2,
      voc: purifier.voc,
      aqi: purifier.aqi,
      online: purifier.online,
    });
  },

  async get_filter_status(service, { fields }) {
    const purifier = await purifierOf(service, fields.device);
    const values = Object.values(purifier.filters);
    return compact({
      pre_filter: purifier.filters.pre,
      max2_filter: purifier.filters.max2,
      odor_filter: purifier.filters.odor,
      lowest: values.length > 0 ? Math.min(...values) : null,
    });
  },

  async set_mode(service, { fields }) {
    const purifier = await purifierOf(service, fields.device);
    logger.info(`Scene action set_mode <- ${fields.mode}`);
    if (purifier.power === false) {
      // A mode only applies to a running purifier.
      await service.command(purifier, FEATURE.POWER, 1);
    }
    const updated = await service.command(
      service.findPurifier(fields.device) ?? purifier,
      FEATURE.MODE,
      fields.mode,
    );
    return { mode: updated.mode };
  },

  async set_off_timer(service, { fields }) {
    const purifier = await purifierOf(service, fields.device);
    const minutes = Number(fields.minutes);
    logger.info(`Scene action set_off_timer <- ${minutes} min`);
    const updated = await service.command(purifier, FEATURE.TIMER, minutes);
    return { minutes: updated.timerRemaining };
  },
};
