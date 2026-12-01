# Coway

Control your **Coway AIRMEGA** air purifiers from Gladys and follow the air quality and the filters, through the Coway IoCare cloud (the account of the **IoCare+** mobile app).

## Requirements

- Your purifiers are set up in the **Coway IoCare+** app and connected to Wi-Fi.
- The e-mail and password of that Coway account.

The integration goes through the Coway cloud: Coway offers no local access to its purifiers.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Coway** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab of the integration:

| Field                          | What to enter                                                                                                                                      |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Coway account e-mail**       | The e-mail you sign in with in the IoCare+ app.                                                                                                    |
| **Coway account password**     | The password of that account.                                                                                                                      |
| **Skip the password change**   | Coway asks to change a password older than 60 days, which blocks the sign-in. Enabled, the integration answers "later" for you, like the app does. |
| **Refresh interval (s)**       | How often the purifiers are read (120 s by default, 60 s minimum).                                                                                 |
| **Filter alert threshold (%)** | The "Filter to replace" scene trigger fires when a filter falls to this remaining life (10 % by default).                                          |

Save, then click **Test the connection**: the integration tells how many purifiers it found. The connection status of the Configuration screen explains any problem (wrong password, password change requested, servers under maintenance...).

> Coway blocks for about 24 hours an account that signs in too often. The integration signs in once and then renews its access: do not lower the refresh interval below one minute.

## Devices

Open the **Discovery** tab and add your purifiers. Each purifier offers, when the model supports it:

- **Power** (on/off);
- **Mode**: auto, night, eco (AIRMEGA AP-1512HHS), rapid (AIRMEGA 250S) or manual;
- **Fan speed** (1 to 3, switches to manual mode);
- **Light** and **Button lock**;
- **Off timer** (1, 2, 4 or 8 hours) and its remaining time;
- **Smart mode sensitivity**;
- the sensors **PM2.5**, **PM10**, **CO2**, **volatile organic compounds** and **indoor air quality index**;
- the remaining life of the **pre-filter**, the **MAX2 filter** and the **odor filter**.

A purifier that loses its Wi-Fi shows an "unreachable" badge.

## Scenes and dashboards

Scene triggers:

- **Air quality changed**: the air quality grade of a purifier changed (filter by purifier and by new grade: good, moderate, unhealthy, very unhealthy). Variables: purifier name, grade, previous grade, PM2.5, PM10.
- **Filter to replace**: a filter fell to the alert threshold (filter by purifier and filter). Variables: purifier name, filter, remaining life.
- **Purifier online or offline**: a purifier lost its connection to the Coway cloud, or came back.

Scene actions:

- **Refresh the purifiers**: reads the Coway cloud now (outputs: purifiers found, purifiers online).
- **Get the air quality**: latest grade, PM2.5, PM10, CO2, VOC and index of a purifier, usable in a message.
- **Get the filter status**: remaining life of each filter and of the most worn one.
- **Set the purifier mode**: auto, night, eco, rapid or manual (turns the purifier on if needed).
- **Set the off timer**: turns the purifier off after 1, 2, 4 or 8 hours, or cancels the timer.

Dashboard widget **Coway purifier**: live PM2.5, PM10 and filter tiles, air quality grade, mode, speed, most worn filter and connection, with power, auto and night buttons. Choose the purifier in the widget settings (the first one of the account otherwise).

The usual device features (power, mode, speed...) can of course also be used in scenes and on the dashboard like any Gladys device.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/prohand/gladys-coway/issues).
