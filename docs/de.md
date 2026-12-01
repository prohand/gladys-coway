# Coway

Steuern Sie Ihre **Coway-AIRMEGA**-Luftreiniger aus Gladys und verfolgen Sie Luftqualität und Filterzustand über die Coway-IoCare-Cloud (das Konto der Mobil-App **IoCare+**).

## Voraussetzungen

- Ihre Luftreiniger sind in der App **Coway IoCare+** eingerichtet und mit dem WLAN verbunden.
- Die E-Mail und das Passwort dieses Coway-Kontos.

Die Integration nutzt die Coway-Cloud: Coway bietet keinen lokalen Zugriff auf seine Luftreiniger.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store der externen Integrationen.
2. Suchen Sie **Coway** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container startet: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** der Integration:

| Feld                              | Eingabe                                                                                                                                                         |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **E-Mail des Coway-Kontos**       | Die E-Mail, mit der Sie sich in der IoCare+-App anmelden.                                                                                                       |
| **Passwort des Coway-Kontos**     | Das Passwort dieses Kontos.                                                                                                                                     |
| **Passwortänderung überspringen** | Coway verlangt, ein über 60 Tage altes Passwort zu ändern, was die Anmeldung blockiert. Aktiviert, antwortet die Integration für Sie mit „später“, wie die App. |
| **Aktualisierungsintervall (s)**  | Wie oft die Luftreiniger gelesen werden (standardmäßig 120 s, mindestens 60 s).                                                                                 |
| **Filter-Warnschwelle (%)**       | Der Szenenauslöser „Filter zu ersetzen“ wird ausgelöst, wenn ein Filter auf diese Restlebensdauer fällt (standardmäßig 10 %).                                   |

Speichern Sie und klicken Sie auf **Verbindung testen**: Die Integration meldet, wie viele Luftreiniger sie gefunden hat. Der Verbindungsstatus im Konfigurationsbildschirm erklärt jedes Problem (Passwort abgelehnt, Passwortänderung verlangt, Server in Wartung…).

> Coway sperrt ein Konto, das sich zu oft anmeldet, für etwa 24 Stunden. Die Integration meldet sich einmal an und erneuert dann ihren Zugang: Setzen Sie das Aktualisierungsintervall nicht unter eine Minute.

## Geräte

Öffnen Sie den Reiter **Erkennung** und fügen Sie Ihre Luftreiniger hinzu. Jeder Luftreiniger bietet, sofern das Modell es unterstützt:

- **Ein/Aus**;
- **Modus**: Auto, Nacht, Eco (AIRMEGA AP-1512HHS), Schnell (AIRMEGA 250S) oder Manuell;
- **Lüfterstufe** (1 bis 3, wechselt in den manuellen Modus);
- **Licht** und **Tastensperre**;
- **Ausschalttimer** (1, 2, 4 oder 8 Stunden) und die Restzeit;
- **Empfindlichkeit des Smart-Modus**;
- die Sensoren **PM2.5**, **PM10**, **CO2**, **flüchtige organische Verbindungen** und **Raumluftqualitätsindex**;
- die Restlebensdauer von **Vorfilter**, **MAX2-Filter** und **Geruchsfilter**.

Ein Luftreiniger ohne WLAN zeigt das Abzeichen „nicht erreichbar“.

## Szenen und Dashboards

Szenenauslöser:

- **Luftqualität geändert**: Die Luftqualitätsstufe eines Luftreinigers hat sich geändert (Filter nach Luftreiniger und neuer Stufe: gut, mäßig, schlecht, sehr schlecht). Variablen: Name des Luftreinigers, Stufe, vorherige Stufe, PM2.5, PM10.
- **Filter zu ersetzen**: Ein Filter ist auf die Warnschwelle gefallen (Filter nach Luftreiniger und Filter). Variablen: Name des Luftreinigers, Filter, Restlebensdauer.
- **Luftreiniger online oder offline**: Ein Luftreiniger hat die Verbindung zur Coway-Cloud verloren oder wiederhergestellt.

Szenenaktionen:

- **Luftreiniger aktualisieren**: liest sofort die Coway-Cloud (Ausgaben: gefundene Luftreiniger, Luftreiniger online).
- **Luftqualität abrufen**: letzte Stufe, PM2.5, PM10, CO2, VOC und Index eines Luftreinigers, z. B. für eine Nachricht.
- **Filterzustand abrufen**: Restlebensdauer jedes Filters und des am stärksten abgenutzten.
- **Luftreiniger-Modus einstellen**: Auto, Nacht, Eco, Schnell oder Manuell (schaltet den Luftreiniger bei Bedarf ein).
- **Ausschalttimer einstellen**: schaltet den Luftreiniger nach 1, 2, 4 oder 8 Stunden aus oder bricht den Timer ab.

Dashboard-Widget **Coway-Luftreiniger**: Live-Kacheln PM2.5, PM10 und Filter, Luftqualitätsstufe, Modus, Stufe, abgenutztester Filter und Verbindung, mit den Tasten Ein/Aus, Auto und Nacht. Wählen Sie den Luftreiniger in den Widget-Einstellungen (sonst der erste des Kontos).

Die üblichen Gerätefunktionen (Ein/Aus, Modus, Stufe…) lassen sich natürlich wie bei jedem Gladys-Gerät auch in Szenen und auf dem Dashboard nutzen.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-coway/issues).
