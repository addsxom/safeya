/**
 * Traductions initiales du catalogue (allemand, italien, anglais), chargées par
 * `npm run db:seed` uniquement là où aucune traduction n'existe encore.
 * À faire relire par des personnes de langue maternelle avant le lancement.
 */
import type { ProductTranslation, Spec } from "../lib/db/schema";

type L = "de" | "it" | "en";

const PENDING: Record<L, string> = { de: "In Prüfung", it: "In fase di convalida", en: "Being validated" };

function tests(l: L): Spec[] {
  const t = {
    de: [
      ["Lautstärke", "Labormessung geplant"],
      ["Stürze & Stösse", "Tests laufen"],
      ["Feuchtigkeit / Wasserdichtigkeit", "Kein IP-Schutzgrad beansprucht"],
      ["Halt des Karabiners", "Tests laufen"],
    ],
    it: [
      ["Potenza sonora", "Misurazione in laboratorio prevista"],
      ["Cadute e urti", "Test in corso"],
      ["Umidità / impermeabilità", "Nessun grado IP dichiarato"],
      ["Tenuta del moschettone", "Test in corso"],
    ],
    en: [
      ["Sound level", "Laboratory measurement planned"],
      ["Drops & impacts", "Tests in progress"],
      ["Moisture / water resistance", "No IP rating claimed"],
      ["Carabiner strength", "Tests in progress"],
    ],
  }[l];
  return t.map(([label, value]) => ({ label, value, pending: true }));
}

export const productTranslations: Record<string, Record<L, ProductTranslation>> = {
  essential: {
    de: {
      pitch: "Der essenzielle persönliche Alarm: kompakt, elegant, einfach zu bedienen.",
      description:
        "SAFEYA Essential ist ein eigenständiger persönlicher Alarm. Ein Druck auf den Knopf löst ein Signal aus, das Aufmerksamkeit erregt — für Sie selbst oder für jemanden, der Hilfe braucht. Keine App, keine Einstellungen.",
      details: {
        highlights: ["Akustischer Alarm", "Kompaktes Format", "Integrierter Karabiner"],
        specs: [
          { label: "Typ", value: "Akustischer persönlicher Alarm" },
          { label: "Auslösung", value: "Zentraler Knopf" },
          { label: "Befestigung", value: "Metallkarabiner" },
          { label: "Lautstärke", value: PENDING.de, pending: true },
          { label: "Abmessungen & Gewicht", value: PENDING.de, pending: true },
        ],
        materials: ["Polymergehäuse (endgültige Referenz zu bestätigen)", "Ring und Karabiner aus Metall, gold- oder silberfarben je nach Farbe"],
        tests: tests("de"),
        battery: [
          { label: "Stromversorgung", value: "Wiederaufladbarer Akku (zu bestätigen)", pending: true },
          { label: "Akkulaufzeit", value: PENDING.de, pending: true },
        ],
        usage: [
          "Befestigen Sie SAFEYA an Ihrer Tasche, Ihren Schlüsseln oder Ihrem Gürtel.",
          "Drücken Sie bei Bedarf fest auf den zentralen Knopf: Der Alarm wird ausgelöst.",
          "Zum Ausschalten folgen Sie dem Vorgehen in der beiliegenden Anleitung.",
          "Im Notfall immer die Rettungsdienste rufen: 117, 144 oder 112.",
        ],
        packaging: "Feste Box in Schwarz und Champagner, Polsterung aus Recyclingpapier, mehrsprachige Anleitung.",
        warranty: "Die Garantiebedingungen werden mit den offiziellen Produkten veröffentlicht.",
      },
    },
    it: {
      pitch: "L'allarme personale essenziale: compatto, elegante, semplice da usare.",
      description:
        "SAFEYA Essential è un allarme personale autonomo. Una pressione sul pulsante attiva un segnale sonoro per attirare l'attenzione — per te, o per qualcuno che ha bisogno di aiuto. Nessuna app, nessuna impostazione.",
      details: {
        highlights: ["Allarme sonoro", "Formato compatto", "Moschettone integrato"],
        specs: [
          { label: "Tipo", value: "Allarme personale sonoro" },
          { label: "Attivazione", value: "Pulsante centrale" },
          { label: "Fissaggio", value: "Moschettone in metallo" },
          { label: "Livello sonoro", value: PENDING.it, pending: true },
          { label: "Dimensioni e peso", value: PENDING.it, pending: true },
        ],
        materials: ["Scocca in polimero (riferimento finale da confermare)", "Anello e moschettone in metallo, finitura dorata o argentata a seconda del colore"],
        tests: tests("it"),
        battery: [
          { label: "Alimentazione", value: "Batteria ricaricabile (da confermare)", pending: true },
          { label: "Autonomia", value: PENDING.it, pending: true },
        ],
        usage: [
          "Aggancia SAFEYA alla borsa, alle chiavi o alla cintura.",
          "In caso di necessità, premi con decisione il pulsante centrale: l'allarme si attiva.",
          "Per spegnerlo, segui la procedura indicata nelle istruzioni fornite.",
          "In caso di emergenza chiama sempre i soccorsi: 117, 144 o 112.",
        ],
        packaging: "Astuccio rigido nero e champagne, imbottitura in carta riciclata, istruzioni multilingue.",
        warranty: "Le condizioni di garanzia saranno pubblicate con i prodotti ufficiali.",
      },
    },
    en: {
      pitch: "The essential personal alarm: compact, elegant, easy to use.",
      description:
        "SAFEYA Essential is a standalone personal alarm. One press of the button sets off a sound signal to draw attention — for you, or for someone who needs help. No app, no settings.",
      details: {
        highlights: ["Sound alarm", "Compact format", "Built-in carabiner"],
        specs: [
          { label: "Type", value: "Personal sound alarm" },
          { label: "Activation", value: "Central button" },
          { label: "Attachment", value: "Metal carabiner" },
          { label: "Sound level", value: PENDING.en, pending: true },
          { label: "Dimensions & weight", value: PENDING.en, pending: true },
        ],
        materials: ["Polymer casing (final reference to be confirmed)", "Metal ring and carabiner, gold or silver finish depending on the colour"],
        tests: tests("en"),
        battery: [
          { label: "Power", value: "Rechargeable battery (to be confirmed)", pending: true },
          { label: "Battery life", value: PENDING.en, pending: true },
        ],
        usage: [
          "Clip SAFEYA to your bag, keys or belt.",
          "When needed, press the central button firmly: the alarm goes off.",
          "To stop it, follow the procedure in the instructions provided.",
          "In an emergency, always call emergency services: 117, 144 or 112.",
        ],
        packaging: "Rigid black and champagne case, recycled paper padding, multilingual instructions.",
        warranty: "Warranty terms will be published with the official products.",
      },
    },
  },
  connect: {
    de: {
      badge: "Vernetzt",
      pitch: "Mehr als ein Alarm: ein Schutz, der mit Ihrem Smartphone verbunden ist.",
      description:
        "SAFEYA Connect übernimmt den akustischen Alarm des Essential und verbindet sich zusätzlich mit Ihrem Smartphone, um Angehörige zu benachrichtigen. Diese vernetzten Funktionen sind in Entwicklung und stehen unter Vorbehalt der technischen Validierung.",
      details: {
        highlights: ["Akustischer Alarm", "Smartphone-App*", "Angehörige alarmieren*"],
        specs: [
          { label: "Typ", value: "Vernetzter persönlicher Alarm" },
          { label: "Auslösung", value: "Zentraler Knopf" },
          { label: "Smartphone-Verbindung", value: "Unter Vorbehalt der technischen Validierung", pending: true },
          { label: "Angehörige alarmieren", value: "Unter Vorbehalt der technischen Validierung", pending: true },
          { label: "Kompatibilität iOS / Android", value: PENDING.de, pending: true },
          { label: "Lautstärke", value: PENDING.de, pending: true },
        ],
        materials: ["Polymergehäuse (endgültige Referenz zu bestätigen)", "Ring und Karabiner aus Metall"],
        tests: [...tests("de"), { label: "Drahtlose Verbindung", value: "Tests laufen", pending: true }],
        battery: [
          { label: "Stromversorgung", value: "Wiederaufladbarer Akku (zu bestätigen)", pending: true },
          { label: "Akkulaufzeit", value: PENDING.de, pending: true },
        ],
        usage: [
          "Installieren Sie die SAFEYA-App (zum Launch verfügbar) und koppeln Sie den Alarm.",
          "Wählen Sie die Angehörigen, die benachrichtigt werden sollen.",
          "Drücken Sie bei Bedarf auf den Knopf: Der Alarm ertönt und, falls die Funktion bestätigt ist, werden Ihre Angehörigen benachrichtigt.",
          "SAFEYA ersetzt keine Rettungsdienste: 117, 144 oder 112.",
        ],
        packaging: "Feste Box in Schwarz und Champagner, Ladekabel, mehrsprachige Anleitung.",
        warranty: "Die Garantiebedingungen werden mit den offiziellen Produkten veröffentlicht.",
      },
    },
    it: {
      badge: "Connesso",
      pitch: "Più di un allarme: una protezione collegata al tuo smartphone.",
      description:
        "SAFEYA Connect riprende l'allarme sonoro dell'Essential e aggiunge un collegamento con lo smartphone per avvisare i tuoi cari. Queste funzioni connesse sono in sviluppo e restano con riserva di convalida tecnica.",
      details: {
        highlights: ["Allarme sonoro", "App per smartphone*", "Avviso ai propri cari*"],
        specs: [
          { label: "Tipo", value: "Allarme personale connesso" },
          { label: "Attivazione", value: "Pulsante centrale" },
          { label: "Collegamento allo smartphone", value: "Con riserva di convalida tecnica", pending: true },
          { label: "Avviso ai propri cari", value: "Con riserva di convalida tecnica", pending: true },
          { label: "Compatibilità iOS / Android", value: PENDING.it, pending: true },
          { label: "Livello sonoro", value: PENDING.it, pending: true },
        ],
        materials: ["Scocca in polimero (riferimento finale da confermare)", "Anello e moschettone in metallo"],
        tests: [...tests("it"), { label: "Connessione wireless", value: "Test in corso", pending: true }],
        battery: [
          { label: "Alimentazione", value: "Batteria ricaricabile (da confermare)", pending: true },
          { label: "Autonomia", value: PENDING.it, pending: true },
        ],
        usage: [
          "Installa l'app SAFEYA (disponibile al lancio) e abbina l'allarme.",
          "Scegli le persone care da avvisare.",
          "In caso di necessità, premi il pulsante: l'allarme suona e, se la funzione è convalidata, i tuoi cari vengono avvisati.",
          "SAFEYA non sostituisce i soccorsi: 117, 144 o 112.",
        ],
        packaging: "Astuccio rigido nero e champagne, cavo di ricarica, istruzioni multilingue.",
        warranty: "Le condizioni di garanzia saranno pubblicate con i prodotti ufficiali.",
      },
    },
    en: {
      badge: "Connected",
      pitch: "More than an alarm: protection linked to your smartphone.",
      description:
        "SAFEYA Connect takes the Essential's sound alarm and adds a link to your smartphone to notify your loved ones. These connected features are in development and remain subject to technical validation.",
      details: {
        highlights: ["Sound alarm", "Smartphone app*", "Alert loved ones*"],
        specs: [
          { label: "Type", value: "Connected personal alarm" },
          { label: "Activation", value: "Central button" },
          { label: "Smartphone connection", value: "Subject to technical validation", pending: true },
          { label: "Alert loved ones", value: "Subject to technical validation", pending: true },
          { label: "iOS / Android compatibility", value: PENDING.en, pending: true },
          { label: "Sound level", value: PENDING.en, pending: true },
        ],
        materials: ["Polymer casing (final reference to be confirmed)", "Metal ring and carabiner"],
        tests: [...tests("en"), { label: "Wireless connection", value: "Tests in progress", pending: true }],
        battery: [
          { label: "Power", value: "Rechargeable battery (to be confirmed)", pending: true },
          { label: "Battery life", value: PENDING.en, pending: true },
        ],
        usage: [
          "Install the SAFEYA app (available at launch) and pair the alarm.",
          "Choose the loved ones to notify.",
          "When needed, press the button: the alarm sounds and, if the feature is validated, your loved ones are notified.",
          "SAFEYA does not replace emergency services: 117, 144 or 112.",
        ],
        packaging: "Rigid black and champagne case, charging cable, multilingual instructions.",
        warranty: "Warranty terms will be published with the official products.",
      },
    },
  },
  love: {
    de: {
      name: "SAFEYA Love Box",
      badge: "Limitierte Edition",
      pitch: "Alarm Connect, ewige Rose, Armband, Schokolade und personalisierbare Karte.",
      description:
        "Die SAFEYA-Box zum Valentinstag: eine Aufmerksamkeit, die schützt. Sie enthält einen Alarm Connect, eine ewige Rose, ein Armband, Schokolade und eine personalisierbare Karte. Limitierte Edition.",
      details: {
        highlights: ["Alarm Connect", "Ewige Rose", "Personalisierbare Karte"],
        specs: [
          { label: "Inhalt", value: "Alarm Connect + 4 Accessoires" },
          { label: "Karte", value: "Personalisierbare Botschaft" },
          { label: "Funktionen des Alarms", value: "Siehe SAFEYA Connect", pending: true },
        ],
        contents: ["Alarm SAFEYA Connect", "Ewige Rose unter Glasglocke", "Herz-Armband", "Schokoladenauswahl", "Personalisierbare Karte «Weil ich dich liebe…»"],
        materials: ["Feste Box in Bordeaux, Satinband", "Alarm: siehe SAFEYA Connect"],
        tests: tests("de"),
        battery: [{ label: "Akkulaufzeit des Alarms", value: PENDING.de, pending: true }],
        usage: ["Verschenken Sie die Box so, wie sie ist; die Karte kann bei der Bestellung personalisiert werden.", "Für die Anwendung des Alarms siehe die Produktseite SAFEYA Connect."],
        packaging: "Feste Box in Bordeaux mit Magnetverschluss, Satinpolsterung.",
        warranty: "Garantie des Alarms: Bedingungen werden mit den offiziellen Produkten veröffentlicht.",
      },
    },
    it: {
      name: "Cofanetto SAFEYA Love",
      badge: "Edizione limitata",
      pitch: "Allarme Connect, rosa stabilizzata, braccialetto, cioccolatini e biglietto personalizzabile.",
      description:
        "Il cofanetto SAFEYA di San Valentino: un'attenzione che protegge. Contiene un allarme Connect, una rosa stabilizzata, un braccialetto, cioccolatini e un biglietto personalizzabile. Edizione limitata.",
      details: {
        highlights: ["Allarme Connect", "Rosa stabilizzata", "Biglietto personalizzabile"],
        specs: [
          { label: "Contenuto", value: "Allarme Connect + 4 accessori" },
          { label: "Biglietto", value: "Messaggio personalizzabile" },
          { label: "Funzioni dell'allarme", value: "Vedi SAFEYA Connect", pending: true },
        ],
        contents: ["Allarme SAFEYA Connect", "Rosa stabilizzata sotto campana", "Braccialetto a cuore", "Assortimento di cioccolatini", "Biglietto «Perché ti amo…» personalizzabile"],
        materials: ["Cofanetto rigido bordeaux, nastro in raso", "Allarme: vedi SAFEYA Connect"],
        tests: tests("it"),
        battery: [{ label: "Autonomia dell'allarme", value: PENDING.it, pending: true }],
        usage: ["Regala il cofanetto così com'è; il biglietto può essere personalizzato al momento dell'ordine.", "Per l'uso dell'allarme, vedi la scheda SAFEYA Connect."],
        packaging: "Cofanetto rigido bordeaux con chiusura magnetica, imbottitura in raso.",
        warranty: "Garanzia dell'allarme: condizioni pubblicate con i prodotti ufficiali.",
      },
    },
    en: {
      name: "SAFEYA Love Box",
      badge: "Limited edition",
      pitch: "Connect alarm, preserved rose, bracelet, chocolates and a personalised card.",
      description:
        "The SAFEYA Valentine's box: a gesture that protects. It includes a Connect alarm, a preserved rose, a bracelet, chocolates and a personalised card. Limited edition.",
      details: {
        highlights: ["Connect alarm", "Preserved rose", "Personalised card"],
        specs: [
          { label: "Contents", value: "Connect alarm + 4 accessories" },
          { label: "Card", value: "Personalised message" },
          { label: "Alarm features", value: "See SAFEYA Connect", pending: true },
        ],
        contents: ["SAFEYA Connect alarm", "Preserved rose under a glass dome", "Heart bracelet", "Assorted chocolates", "Personalised “Because I love you…” card"],
        materials: ["Rigid burgundy box, satin ribbon", "Alarm: see SAFEYA Connect"],
        tests: tests("en"),
        battery: [{ label: "Alarm battery life", value: PENDING.en, pending: true }],
        usage: ["Give the box as it is; the card can be personalised when ordering.", "For how to use the alarm, see the SAFEYA Connect page."],
        packaging: "Rigid burgundy box with magnetic closure, satin padding.",
        warranty: "Alarm warranty: terms published with the official products.",
      },
    },
  },
};

export const finishTranslations: Record<string, Record<L, string>> = {
  ivoire: { de: "Elfenbein", it: "Avorio", en: "Ivory" },
  champagne: { de: "Champagner", it: "Champagne", en: "Champagne" },
  "rose-nude": { de: "Nude-Rosa", it: "Rosa nude", en: "Nude pink" },
  bordeaux: { de: "Bordeaux", it: "Bordeaux", en: "Burgundy" },
  "noir-mat": { de: "Mattschwarz", it: "Nero opaco", en: "Matte black" },
  graphite: { de: "Graphit", it: "Grafite", en: "Graphite" },
  titane: { de: "Titan", it: "Titanio", en: "Titanium" },
  "bleu-nuit": { de: "Nachtblau", it: "Blu notte", en: "Midnight blue" },
};

export const collectionTranslations: Record<string, Record<L, { name: string; tagline: string }>> = {
  signature: {
    de: { name: "Signature", tagline: "Helle Ausführungen, Details in Champagner." },
    it: { name: "Signature", tagline: "Finiture luminose, dettagli champagne." },
    en: { name: "Signature", tagline: "Luminous finishes, champagne details." },
  },
  onyx: {
    de: { name: "Onyx", tagline: "Matte Schlichtheit, markanter Charakter." },
    it: { name: "Onyx", tagline: "Sobrietà opaca, carattere deciso." },
    en: { name: "Onyx", tagline: "Matte restraint, bold character." },
  },
};
