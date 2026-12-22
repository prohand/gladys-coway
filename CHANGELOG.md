# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-22

- Maintenance release, no functional change.

## [1.1.0] - 2026-12-01

### Added

- First version of the Coway integration, created from the Gladys JavaScript template.
- Coway IoCare cloud client: sign-in with the IoCare+ account (e-mail and password, optional password change skip), token refresh, purifiers of every place, status, air quality, filters and commands.
- One Gladys device per Coway purifier: power, mode (auto, night, eco, rapid, manual), fan speed, light, button lock, off timer and remaining time, smart mode sensitivity, PM2.5, PM10, CO2, VOC, indoor air quality index and remaining life of the pre-filter, MAX2 and odor filters.
- Cloud transport badge, "unreachable" when a purifier is offline, and connection status with a clear message (wrong password, password change requested, blocked account, maintenance).
- Scene triggers: air quality changed, filter to replace, purifier online or offline.
- Scene actions: refresh the purifiers, get the air quality, get the filter status, set the mode, set the off timer.
- "Coway purifier" dashboard widget and "Test the connection" action.
- Documentation in English, French, German and Spanish, and a cover image.

### Changed

- SDK `@gladysassistant/integration-sdk` checked at its latest version (0.16.1).

### Removed

- Template example code: demo devices, Open-Meteo weather driver, their manifest entries, tests and documentation.

[Unreleased]: https://github.com/prohand/gladys-coway/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/prohand/gladys-coway/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/prohand/gladys-coway/releases/tag/v1.1.0
