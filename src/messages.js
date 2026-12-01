// -----------------------------------------------------------------------------
// User-facing texts shown by the code (connection status, action results,
// widget labels), in the four languages of the manifest. Gladys picks the
// language of the user; `en` is the mandatory fallback.
// -----------------------------------------------------------------------------

export const CONNECTION_MESSAGES = {
  not_configured: {
    en: 'Enter the e-mail and password of your Coway IoCare+ account.',
    fr: 'Saisissez l’e-mail et le mot de passe de votre compte Coway IoCare+.',
    de: 'Geben Sie die E-Mail und das Passwort Ihres Coway-IoCare+-Kontos ein.',
    es: 'Introduzca el correo y la contraseña de su cuenta Coway IoCare+.',
  },
  auth: {
    en: 'Coway refused the e-mail or the password.',
    fr: 'Coway a refusé l’e-mail ou le mot de passe.',
    de: 'Coway hat die E-Mail oder das Passwort abgelehnt.',
    es: 'Coway rechazó el correo o la contraseña.',
  },
  password_expired: {
    en: 'Coway asks for a password change: change it in the app, or enable "Skip the password change".',
    fr: 'Coway demande de changer le mot de passe : changez-le dans l’application ou activez « Ignorer le changement de mot de passe ».',
    de: 'Coway verlangt eine Passwortänderung: ändern Sie es in der App oder aktivieren Sie „Passwortänderung überspringen“.',
    es: 'Coway pide cambiar la contraseña: cámbiela en la app o active «Omitir el cambio de contraseña».',
  },
  rate_limited: {
    en: 'Coway blocked the account after too many sign-ins: wait 24 hours.',
    fr: 'Coway a bloqué le compte après trop de connexions : attendez 24 heures.',
    de: 'Coway hat das Konto nach zu vielen Anmeldungen gesperrt: 24 Stunden warten.',
    es: 'Coway bloqueó la cuenta tras demasiados inicios de sesión: espere 24 horas.',
  },
  maintenance: {
    en: 'Coway servers are under maintenance, retrying later.',
    fr: 'Les serveurs Coway sont en maintenance, nouvel essai plus tard.',
    de: 'Die Coway-Server werden gewartet, neuer Versuch später.',
    es: 'Los servidores de Coway están en mantenimiento, se reintentará más tarde.',
  },
  network: {
    en: 'Cannot reach the Coway servers, retrying later.',
    fr: 'Impossible de joindre les serveurs Coway, nouvel essai plus tard.',
    de: 'Die Coway-Server sind nicht erreichbar, neuer Versuch später.',
    es: 'No se puede contactar con los servidores de Coway, se reintentará más tarde.',
  },
  api: {
    en: 'Coway answered with an error, check the integration logs.',
    fr: 'Coway a répondu par une erreur, consultez les logs de l’intégration.',
    de: 'Coway hat mit einem Fehler geantwortet, prüfen Sie die Protokolle der Integration.',
    es: 'Coway respondió con un error, consulte los registros de la integración.',
  },
};

/**
 * Message of the connection status for an error of the Coway client.
 */
export function connectionMessage(err) {
  return CONNECTION_MESSAGES[err?.kind] ?? CONNECTION_MESSAGES.api;
}

export function purifiersFoundMessage(count) {
  return {
    en: `Connected to Coway: ${count} purifier(s) found.`,
    fr: `Connecté à Coway : ${count} purificateur(s) trouvé(s).`,
    de: `Mit Coway verbunden: ${count} Luftreiniger gefunden.`,
    es: `Conectado a Coway: ${count} purificador(es) encontrado(s).`,
  };
}

export const MODE_TEXTS = {
  manual: { en: 'Manual', fr: 'Manuel', de: 'Manuell', es: 'Manual' },
  auto: { en: 'Auto', fr: 'Auto', de: 'Auto', es: 'Auto' },
  night: { en: 'Night', fr: 'Nuit', de: 'Nacht', es: 'Noche' },
  eco: { en: 'Eco', fr: 'Éco', de: 'Eco', es: 'Eco' },
  rapid: { en: 'Rapid', fr: 'Rapide', de: 'Schnell', es: 'Rápido' },
};

export const GRADE_TEXTS = {
  good: { en: 'Good', fr: 'Bonne', de: 'Gut', es: 'Buena' },
  moderate: { en: 'Moderate', fr: 'Moyenne', de: 'Mäßig', es: 'Moderada' },
  unhealthy: { en: 'Unhealthy', fr: 'Mauvaise', de: 'Schlecht', es: 'Mala' },
  very_unhealthy: {
    en: 'Very unhealthy',
    fr: 'Très mauvaise',
    de: 'Sehr schlecht',
    es: 'Muy mala',
  },
};
