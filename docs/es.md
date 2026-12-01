# Coway

Controle sus purificadores de aire **Coway AIRMEGA** desde Gladys y siga la calidad del aire y el estado de los filtros, a través de la nube Coway IoCare (la cuenta de la app móvil **IoCare+**).

## Requisitos

- Sus purificadores están configurados en la app **Coway IoCare+** y conectados al Wi-Fi.
- El correo y la contraseña de esa cuenta Coway.

La integración pasa por la nube de Coway: Coway no ofrece acceso local a sus purificadores.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Coway** y haga clic en **Instalar**.
3. Espere a que el contenedor arranque: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** de la integración:

| Campo                               | Qué introducir                                                                                                                                                 |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Correo de la cuenta Coway**       | El correo con el que inicia sesión en la app IoCare+.                                                                                                          |
| **Contraseña de la cuenta Coway**   | La contraseña de esa cuenta.                                                                                                                                   |
| **Omitir el cambio de contraseña**  | Coway pide cambiar una contraseña de más de 60 días, lo que bloquea el inicio de sesión. Activado, la integración responde «más tarde» por usted, como la app. |
| **Intervalo de actualización (s)**  | Frecuencia de lectura de los purificadores (120 s por defecto, 60 s como mínimo).                                                                              |
| **Umbral de alerta de filtros (%)** | El disparador de escena «Filtro a sustituir» se activa cuando un filtro baja a esta vida útil restante (10 % por defecto).                                     |

Guarde y haga clic en **Probar la conexión**: la integración indica cuántos purificadores encontró. El estado de conexión de la pantalla de configuración explica cualquier problema (contraseña rechazada, cambio de contraseña solicitado, servidores en mantenimiento…).

> Coway bloquea durante unas 24 horas una cuenta que inicia sesión demasiado a menudo. La integración inicia sesión una vez y luego renueva su acceso: no baje el intervalo de actualización por debajo de un minuto.

## Dispositivos

Abra la pestaña **Descubrimiento** y añada sus purificadores. Cada purificador ofrece, si el modelo lo permite:

- **Encendido/apagado**;
- **Modo**: auto, noche, eco (AIRMEGA AP-1512HHS), rápido (AIRMEGA 250S) o manual;
- **Velocidad del ventilador** (1 a 3, pasa al modo manual);
- **Luz** y **Bloqueo de botones**;
- **Apagado programado** (1, 2, 4 u 8 horas) y el tiempo restante;
- **Sensibilidad del modo inteligente**;
- los sensores **PM2.5**, **PM10**, **CO2**, **compuestos orgánicos volátiles** e **índice de calidad del aire interior**;
- la vida útil restante del **prefiltro**, del **filtro MAX2** y del **filtro antiolores**.

Un purificador que pierde el Wi-Fi muestra una insignia «inalcanzable».

## Escenas y paneles

Disparadores de escena:

- **Calidad del aire cambiada**: el nivel de calidad del aire de un purificador cambió (filtro por purificador y por nuevo nivel: buena, moderada, mala, muy mala). Variables: nombre del purificador, nivel, nivel anterior, PM2.5, PM10.
- **Filtro a sustituir**: un filtro bajó al umbral de alerta (filtro por purificador y por filtro). Variables: nombre del purificador, filtro, vida útil restante.
- **Purificador conectado o desconectado**: un purificador perdió su conexión con la nube de Coway, o la recuperó.

Acciones de escena:

- **Actualizar los purificadores**: lee ahora la nube de Coway (salidas: purificadores encontrados, purificadores en línea).
- **Obtener la calidad del aire**: último nivel, PM2.5, PM10, CO2, COV e índice de un purificador, para usar en un mensaje.
- **Obtener el estado de los filtros**: vida útil restante de cada filtro y del más gastado.
- **Cambiar el modo del purificador**: auto, noche, eco, rápido o manual (enciende el purificador si hace falta).
- **Programar el apagado**: apaga el purificador tras 1, 2, 4 u 8 horas, o cancela el temporizador.

Widget de panel **Purificador Coway**: mosaicos en directo PM2.5, PM10 y filtros, nivel de calidad del aire, modo, velocidad, filtro más gastado y conexión, con los botones encendido/apagado, auto y noche. Elija el purificador en los ajustes del widget (si no, el primero de la cuenta).

Las funciones habituales del dispositivo (encendido, modo, velocidad…) también se pueden usar en escenas y en el panel, como cualquier dispositivo de Gladys.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra un issue en el [repositorio de GitHub](https://github.com/prohand/gladys-coway/issues).
