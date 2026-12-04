// -----------------------------------------------------------------------------
// Texts of the integration, in English, French, German and Spanish (English
// fallback).
//
// The manifest carries its own labels; these are the texts the code writes at
// runtime: feature names, statuses, widget contents, toasts, messages of the
// Configuration screen. Vocabulary of the Gladys interface (appareil / Gerät /
// dispositivo) and of amateur astronomers (monture, parquer, suivi, panneau de
// flat / Montierung, parken, Nachführung, Flatpanel / montura, aparcar,
// seguimiento, panel de flats).
// -----------------------------------------------------------------------------

const LANGUAGES = ['en', 'fr', 'de', 'es'];

const TEXTS = {
  type_safetymonitor: {
    en: 'Safety monitor',
    fr: 'Moniteur de sécurité',
    de: 'Sicherheitsmonitor',
    es: 'Monitor de seguridad',
  },
  type_observingconditions: {
    en: 'Weather station',
    fr: 'Station météo',
    de: 'Wetterstation',
    es: 'Estación meteorológica',
  },
  type_dome: { en: 'Roof / dome', fr: 'Toit / coupole', de: 'Dach / Kuppel', es: 'Techo / cúpula' },
  type_telescope: {
    en: 'Telescope mount',
    fr: 'Monture du télescope',
    de: 'Teleskopmontierung',
    es: 'Montura del telescopio',
  },
  type_covercalibrator: {
    en: 'Cover / flat panel',
    fr: 'Cache / panneau de flat',
    de: 'Abdeckung / Flatpanel',
    es: 'Tapa / panel de flats',
  },
  type_switch: {
    en: 'Switch box',
    fr: 'Boîtier de prises',
    de: 'Schaltbox',
    es: 'Caja de interruptores',
  },
  feature_safe: {
    en: 'Observing risk',
    fr: 'Risque pour l’observation',
    de: 'Beobachtungsrisiko',
    es: 'Riesgo para la observación',
  },
  feature_temperature: {
    en: 'Temperature',
    fr: 'Température',
    de: 'Temperatur',
    es: 'Temperatura',
  },
  feature_dew_point: {
    en: 'Dew point',
    fr: 'Point de rosée',
    de: 'Taupunkt',
    es: 'Punto de rocío',
  },
  feature_sky_temperature: {
    en: 'Sky temperature',
    fr: 'Température du ciel',
    de: 'Himmelstemperatur',
    es: 'Temperatura del cielo',
  },
  feature_humidity: { en: 'Humidity', fr: 'Humidité', de: 'Luftfeuchtigkeit', es: 'Humedad' },
  feature_pressure: { en: 'Pressure', fr: 'Pression', de: 'Luftdruck', es: 'Presión' },
  feature_rain_rate: {
    en: 'Rain rate',
    fr: 'Intensité de pluie',
    de: 'Regenrate',
    es: 'Intensidad de lluvia',
  },
  feature_wind_speed: {
    en: 'Wind speed',
    fr: 'Vitesse du vent',
    de: 'Windgeschwindigkeit',
    es: 'Velocidad del viento',
  },
  feature_wind_gust: { en: 'Wind gust', fr: 'Rafales', de: 'Windböen', es: 'Rachas de viento' },
  feature_wind_direction: {
    en: 'Wind direction',
    fr: 'Direction du vent',
    de: 'Windrichtung',
    es: 'Dirección del viento',
  },
  feature_cloud_cover: {
    en: 'Cloud cover (%)',
    fr: 'Couverture nuageuse (%)',
    de: 'Bewölkung (%)',
    es: 'Nubosidad (%)',
  },
  feature_sky_brightness: {
    en: 'Sky brightness',
    fr: 'Luminosité du ciel',
    de: 'Himmelshelligkeit',
    es: 'Brillo del cielo',
  },
  feature_sky_quality: {
    en: 'Sky quality (mag/arcsec²)',
    fr: 'Qualité du ciel (mag/arcsec²)',
    de: 'Himmelsqualität (mag/arcsec²)',
    es: 'Calidad del cielo (mag/arcsec²)',
  },
  feature_shutter: { en: 'Roof', fr: 'Toit', de: 'Dach', es: 'Techo' },
  feature_roof_closed: {
    en: 'Roof closed',
    fr: 'Toit fermé',
    de: 'Dach geschlossen',
    es: 'Techo cerrado',
  },
  feature_shutter_status: {
    en: 'Roof status',
    fr: 'État du toit',
    de: 'Dachstatus',
    es: 'Estado del techo',
  },
  feature_azimuth: {
    en: 'Dome azimuth',
    fr: 'Azimut de la coupole',
    de: 'Kuppelazimut',
    es: 'Acimut de la cúpula',
  },
  feature_status: { en: 'Status', fr: 'État', de: 'Status', es: 'Estado' },
  feature_tracking: { en: 'Tracking', fr: 'Suivi', de: 'Nachführung', es: 'Seguimiento' },
  feature_cover: { en: 'Cover', fr: 'Cache', de: 'Abdeckung', es: 'Tapa' },
  feature_cover_status: {
    en: 'Cover status',
    fr: 'État du cache',
    de: 'Abdeckungsstatus',
    es: 'Estado de la tapa',
  },
  feature_calibrator: {
    en: 'Flat panel brightness',
    fr: 'Luminosité du panneau de flat',
    de: 'Helligkeit des Flatpanels',
    es: 'Brillo del panel de flats',
  },
  shutter_open: { en: 'Open', fr: 'Ouvert', de: 'Offen', es: 'Abierto' },
  shutter_closed: { en: 'Closed', fr: 'Fermé', de: 'Geschlossen', es: 'Cerrado' },
  shutter_opening: { en: 'Opening', fr: 'Ouverture…', de: 'Öffnet…', es: 'Abriendo…' },
  shutter_closing: { en: 'Closing', fr: 'Fermeture…', de: 'Schließt…', es: 'Cerrando…' },
  shutter_error: { en: 'Error', fr: 'Erreur', de: 'Fehler', es: 'Error' },
  cover_not_present: { en: 'None', fr: 'Aucun', de: 'Keine', es: 'Ninguna' },
  cover_closed: { en: 'Closed', fr: 'Fermé', de: 'Geschlossen', es: 'Cerrada' },
  cover_moving: { en: 'Moving', fr: 'En mouvement', de: 'In Bewegung', es: 'Moviéndose' },
  cover_open: { en: 'Open', fr: 'Ouvert', de: 'Offen', es: 'Abierta' },
  cover_unknown: { en: 'Unknown', fr: 'Inconnu', de: 'Unbekannt', es: 'Desconocido' },
  cover_error: { en: 'Error', fr: 'Erreur', de: 'Fehler', es: 'Error' },
  telescope_parked: { en: 'Parked', fr: 'Parqué', de: 'Geparkt', es: 'Aparcado' },
  telescope_slewing: { en: 'Slewing', fr: 'En mouvement', de: 'Schwenkt', es: 'Moviéndose' },
  telescope_tracking: { en: 'Tracking', fr: 'Suivi en cours', de: 'Führt nach', es: 'Siguiendo' },
  telescope_idle: { en: 'Not parked', fr: 'Non parqué', de: 'Nicht geparkt', es: 'No aparcado' },
  safe: { en: 'Safe', fr: 'Sûr', de: 'Sicher', es: 'Seguro' },
  unsafe: { en: 'Unsafe', fr: 'Dangereux', de: 'Unsicher', es: 'Inseguro' },
  unreachable: { en: 'No answer', fr: 'Ne répond pas', de: 'Keine Antwort', es: 'No responde' },
  statusNoServer: {
    en: 'No Alpaca server yet: enter its address, or press “Test the connection” to search the network.',
    fr: 'Aucun serveur Alpaca pour l’instant : saisissez son adresse, ou cliquez sur « Tester la connexion » pour chercher sur le réseau.',
    de: 'Noch kein Alpaca-Server: gib seine Adresse ein oder klicke auf „Verbindung testen“, um das Netzwerk zu durchsuchen.',
    es: 'Aún no hay servidor Alpaca: introduce su dirección o pulsa «Probar la conexión» para buscar en la red.',
  },
  statusUnreachable: {
    en: 'The Alpaca server {server} does not answer ({error}).',
    fr: 'Le serveur Alpaca {server} ne répond pas ({error}).',
    de: 'Der Alpaca-Server {server} antwortet nicht ({error}).',
    es: 'El servidor Alpaca {server} no responde ({error}).',
  },
  statusOk: {
    en: '{servers} Alpaca server(s), {devices} device(s), {answering} answering.',
    fr: '{servers} serveur(s) Alpaca, {devices} appareil(s), {answering} qui répondent.',
    de: '{servers} Alpaca-Server, {devices} Gerät(e), {answering} antworten.',
    es: '{servers} servidor(es) Alpaca, {devices} dispositivo(s), {answering} responden.',
  },
  testServer: {
    en: '{server} ({name}): {list}',
    fr: '{server} ({name}) : {list}',
    de: '{server} ({name}): {list}',
    es: '{server} ({name}): {list}',
  },
  testServerDown: {
    en: '{server}: no answer ({error})',
    fr: '{server} : pas de réponse ({error})',
    de: '{server}: keine Antwort ({error})',
    es: '{server}: sin respuesta ({error})',
  },
  testNoDevice: {
    en: 'no device Gladys handles',
    fr: 'aucun appareil géré par Gladys',
    de: 'kein von Gladys unterstütztes Gerät',
    es: 'ningún dispositivo que Gladys gestione',
  },
  controlOff: {
    en: 'Control is off: Gladys reads only, it moves nothing.',
    fr: 'Commande désactivée : Gladys lit seulement, elle ne bouge rien.',
    de: 'Steuerung aus: Gladys liest nur und bewegt nichts.',
    es: 'Control desactivado: Gladys solo lee, no mueve nada.',
  },
  noObservatory: {
    en: 'No observatory device yet: add your Alpaca devices from the Discover tab.',
    fr: 'Aucun appareil d’observatoire pour l’instant : ajoutez vos appareils Alpaca depuis l’onglet Découverte.',
    de: 'Noch kein Sternwartengerät: füge deine Alpaca-Geräte im Tab Erkennung hinzu.',
    es: 'Aún no hay dispositivos del observatorio: añade tus dispositivos Alpaca desde la pestaña Descubrir.',
  },
  tileClouds: { en: 'Clouds', fr: 'Nuages', de: 'Wolken', es: 'Nubes' },
  tileSkyQuality: {
    en: 'Sky quality',
    fr: 'Qualité ciel',
    de: 'Himmelsqualität',
    es: 'Calidad cielo',
  },
  tileTemperature: { en: 'Temperature', fr: 'Température', de: 'Temperatur', es: 'Temperatura' },
  tileDewMargin: { en: 'Dew margin', fr: 'Marge rosée', de: 'Taupunktabstand', es: 'Margen rocío' },
  tileWind: { en: 'Wind', fr: 'Vent', de: 'Wind', es: 'Viento' },
  tileHumidity: { en: 'Humidity', fr: 'Humidité', de: 'Feuchte', es: 'Humedad' },
  rowSafety: { en: 'Safety', fr: 'Sécurité', de: 'Sicherheit', es: 'Seguridad' },
  rowRoof: { en: 'Roof', fr: 'Toit', de: 'Dach', es: 'Techo' },
  rowTelescope: { en: 'Telescope', fr: 'Télescope', de: 'Teleskop', es: 'Telescopio' },
  rowCover: { en: 'Cover', fr: 'Cache', de: 'Abdeckung', es: 'Tapa' },
  rowWeather: {
    en: 'Weather station',
    fr: 'Station météo',
    de: 'Wetterstation',
    es: 'Estación meteo',
  },
  buttonOpenRoof: {
    en: 'Open the roof',
    fr: 'Ouvrir le toit',
    de: 'Dach öffnen',
    es: 'Abrir el techo',
  },
  buttonCloseRoof: {
    en: 'Close the roof',
    fr: 'Fermer le toit',
    de: 'Dach schließen',
    es: 'Cerrar el techo',
  },
  buttonSecure: { en: 'Secure', fr: 'Mettre en sécurité', de: 'Sichern', es: 'Asegurar' },
  buttonScan: {
    en: 'Search again',
    fr: 'Chercher à nouveau',
    de: 'Erneut suchen',
    es: 'Buscar de nuevo',
  },
  tileAnswering: { en: 'Answering', fr: 'Répondent', de: 'Antworten', es: 'Responden' },
  tileSilent: { en: 'Silent', fr: 'Muets', de: 'Stumm', es: 'Mudos' },
  badgeOk: { en: 'OK', fr: 'OK', de: 'OK', es: 'OK' },
  badgeSilent: { en: 'No answer', fr: 'Muet', de: 'Stumm', es: 'Sin respuesta' },
  moreDevices: {
    en: 'And {n} more device(s).',
    fr: 'Et {n} autre(s) appareil(s).',
    de: 'Und {n} weitere(s) Gerät(e).',
    es: 'Y {n} dispositivo(s) más.',
  },
  noDevices: {
    en: 'The Alpaca servers answer, but list no device Gladys handles (safety monitor, weather, roof, telescope, cover, switches).',
    fr: 'Les serveurs Alpaca répondent, mais ne listent aucun appareil géré par Gladys (sécurité, météo, toit, télescope, cache, prises).',
    de: 'Die Alpaca-Server antworten, listen aber kein von Gladys unterstütztes Gerät (Sicherheit, Wetter, Dach, Teleskop, Abdeckung, Schalter).',
    es: 'Los servidores Alpaca responden, pero no listan ningún dispositivo que Gladys gestione (seguridad, meteo, techo, telescopio, tapa, interruptores).',
  },
  noServers: {
    en: 'No Alpaca server found. Enter its address in the configuration, or search the network.',
    fr: 'Aucun serveur Alpaca trouvé. Saisissez son adresse dans la configuration, ou cherchez sur le réseau.',
    de: 'Kein Alpaca-Server gefunden. Gib seine Adresse in der Konfiguration ein oder durchsuche das Netzwerk.',
    es: 'Ningún servidor Alpaca encontrado. Introduce su dirección en la configuración o busca en la red.',
  },
  rowType: { en: 'Type', fr: 'Type', de: 'Typ', es: 'Tipo' },
  rowServer: { en: 'Server', fr: 'Serveur', de: 'Server', es: 'Servidor' },
  rowNumber: {
    en: 'Device number',
    fr: 'Numéro d’appareil',
    de: 'Gerätenummer',
    es: 'Número de dispositivo',
  },
  rowUniqueId: {
    en: 'Unique id',
    fr: 'Identifiant unique',
    de: 'Eindeutige ID',
    es: 'Identificador único',
  },
  rowDriver: { en: 'Driver', fr: 'Pilote', de: 'Treiber', es: 'Controlador' },
  rowInterface: {
    en: 'Interface version',
    fr: 'Version d’interface',
    de: 'Schnittstellenversion',
    es: 'Versión de interfaz',
  },
  rowLastAnswer: {
    en: 'Last answer',
    fr: 'Dernière réponse',
    de: 'Letzte Antwort',
    es: 'Última respuesta',
  },
  rowError: { en: 'Error', fr: 'Erreur', de: 'Fehler', es: 'Error' },
  toastNoRoof: {
    en: 'No roof or dome shutter answering.',
    fr: 'Aucun toit ni cimier de coupole ne répond.',
    de: 'Kein Dach und kein Kuppelspalt antwortet.',
    es: 'Ningún techo ni compuerta de cúpula responde.',
  },
  toastOpening: {
    en: 'The roof is opening.',
    fr: 'Le toit s’ouvre.',
    de: 'Das Dach öffnet sich.',
    es: 'El techo se está abriendo.',
  },
  toastClosing: {
    en: 'The roof is closing.',
    fr: 'Le toit se ferme.',
    de: 'Das Dach schließt sich.',
    es: 'El techo se está cerrando.',
  },
  toastSecured: {
    en: 'Observatory secured: {n} command(s) sent.',
    fr: 'Observatoire mis en sécurité : {n} commande(s) envoyée(s).',
    de: 'Sternwarte gesichert: {n} Befehl(e) gesendet.',
    es: 'Observatorio asegurado: {n} orden(es) enviada(s).',
  },
  toastSecuredErrors: {
    en: '{n} command(s) sent, with an error: {error}',
    fr: '{n} commande(s) envoyée(s), avec une erreur : {error}',
    de: '{n} Befehl(e) gesendet, mit einem Fehler: {error}',
    es: '{n} orden(es) enviada(s), con un error: {error}',
  },
  toastScanned: {
    en: '{servers} server(s), {devices} device(s) found.',
    fr: '{servers} serveur(s), {devices} appareil(s) trouvés.',
    de: '{servers} Server, {devices} Gerät(e) gefunden.',
    es: '{servers} servidor(es), {devices} dispositivo(s) encontrados.',
  },
  toastControlOff: {
    en: 'Control is off: turn on “Allow the control” in the configuration.',
    fr: 'Commande désactivée : activez « Autoriser la commande » dans la configuration.',
    de: 'Steuerung aus: aktiviere „Steuerung erlauben“ in der Konfiguration.',
    es: 'Control desactivado: activa «Permitir el control» en la configuración.',
  },
  toastFailed: {
    en: 'The device refused: {error}',
    fr: 'L’appareil a refusé : {error}',
    de: 'Das Gerät hat abgelehnt: {error}',
    es: 'El dispositivo rechazó: {error}',
  },
  never: { en: 'never', fr: 'jamais', de: 'nie', es: 'nunca' },
  justNow: { en: 'just now', fr: "à l'instant", de: 'gerade eben', es: 'ahora mismo' },
  minutesAgo: { en: '{n} min ago', fr: 'il y a {n} min', de: 'vor {n} Min.', es: 'hace {n} min' },
  hoursAgo: { en: '{n} h ago', fr: 'il y a {n} h', de: 'vor {n} Std.', es: 'hace {n} h' },
  daysAgo: { en: '{n} d ago', fr: 'il y a {n} j', de: 'vor {n} T.', es: 'hace {n} d' },
};

/**
 * @description Whether a value is one of the languages of the integration.
 * @param {unknown} language - The value.
 * @returns {boolean} A language.
 */
const isLanguage = (language) => LANGUAGES.includes(language);

/**
 * @description A text in a language (English fallback), with its
 * substitutions.
 * @param {string} key - The TEXTS key.
 * @param {string} language - The language.
 * @param {object} [values] - The substitutions.
 * @returns {string} The text.
 * @example
 * t('minutesAgo', 'fr', { n: 3 }); // -> 'il y a 3 min'
 */
function t(key, language, values = {}) {
  const entry = TEXTS[key];
  if (!entry) return key;
  const template = entry[language] ?? entry.en;
  return template.replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ''));
}

/**
 * @description The text in every language, for a multi-language message.
 * @param {string|Function} key - The TEXTS key, or `(language) => string`.
 * @param {object} [values] - The substitutions.
 * @returns {{ en: string, fr: string, de: string, es: string }} The message.
 */
function all(key, values = {}) {
  return Object.fromEntries(
    LANGUAGES.map((language) => [
      language,
      typeof key === 'function' ? key(language) : t(key, language, values),
    ]),
  );
}

const locale = (language) => (isLanguage(language) ? language : 'en');

/**
 * @description A number written in a language ("20,5", "20.5").
 * @param {number} n - The number.
 * @param {string} language - The language.
 * @returns {string} The text.
 */
const formatNumber = (n, language) =>
  new Intl.NumberFormat(locale(language), { maximumFractionDigits: 2 }).format(n);

/**
 * @description How long ago an instant was: "just now", "12 min ago".
 * @param {number} at - The instant, in ms (0: never).
 * @param {number} now - Now, in ms.
 * @param {string} language - The language.
 * @returns {string} The text.
 */
function ago(at, now, language) {
  if (!at) return t('never', language);
  const minutes = Math.floor((now - at) / 60000);
  if (minutes < 1) return t('justNow', language);
  if (minutes < 60) return t('minutesAgo', language, { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return t('hoursAgo', language, { n: hours });
  return t('daysAgo', language, { n: Math.floor(hours / 24) });
}

export { LANGUAGES, TEXTS, isLanguage, t, all, formatNumber, ago };
