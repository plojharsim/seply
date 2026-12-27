/**
 * Seply.cz – příjem objednávek z webu.
 * Nasadit na script.google.com pod účtem seplycz@gmail.com jako webovou aplikaci
 * (Spustit jako: já, Přístup: kdokoli).
 */
const OWNER_EMAIL = "seplycz@gmail.com";
const MAX_PER_DAY = 40;          // ochrana před zahlcením a limitem Gmailu
const MAX_PER_EMAIL_HOUR = 3;

const SERVICES = {
  uvedeni: "Uvedení do provozu",
  prohlidka: "Servisní prohlídka",
  oprava: "Oprava závady",
  montaz: "Montáž / výměna",
  nevim: "Nevím, potřebuji poradit"
};

const APPLIANCES = {
  nevim: "Nevím",
  kondenzacni: "Plynový kondenzační kotel",
  atmosfericky: "Plynový atmosférický kotel",
  ohrivac: "Plynový ohřívač vody",
  elektrokotel: "Elektrokotel",
  g2: "Spotřebič G2 nad 50 kW",
  jiny: "Jiný"
};

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    return handleOrder((e && e.parameter) || {});
  } catch (error) {
    console.error(error);
    return reply({ ok: false, error: "server" });
  } finally {
    lock.releaseLock();
  }
}

function handleOrder(p) {
  if (p.hp_url) return reply({ ok: true }); // past na roboty

  const line = (value, max) => String(value || "").replace(/[\r\n\t]+/g, " ").trim().slice(0, max);
  const order = {
    service: SERVICES[p.service],
    appliance: APPLIANCES[p.appliance] || "Nevím",
    brand: line(p.brand, 30),
    message: String(p.message || "").trim().slice(0, 2000),
    firstName: line(p.firstName, 50),
    lastName: line(p.lastName, 50),
    phone: line(p.phone, 20),
    email: line(p.email, 100),
    street: line(p.street, 100),
    city: line(p.city, 60),
    zip: line(p.zip, 6)
  };

  const complete = order.service && order.firstName && order.lastName && order.street && order.city &&
    /^\+?[0-9 ]{9,19}$/.test(order.phone) &&
    /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/.test(order.email) &&
    /^[0-9]{3} ?[0-9]{2}$/.test(order.zip);
  if (!complete) return reply({ ok: false, error: "invalid" });

  if (!withinLimits(order.email)) return reply({ ok: false, error: "limit" });

  MailApp.sendEmail({
    to: OWNER_EMAIL,
    replyTo: order.email,
    name: "Seply.cz – web",
    subject: "Nová objednávka: " + order.service + " – " + order.firstName + " " + order.lastName + ", " + order.city,
    body: [
      "Nová objednávka z webu seply.cz",
      "",
      "Služba:      " + order.service,
      "Spotřebič:   " + order.appliance,
      "Značka:      " + order.brand,
      "",
      "Jméno:       " + order.firstName + " " + order.lastName,
      "Telefon:     " + order.phone,
      "E-mail:      " + order.email,
      "Adresa:      " + order.street + ", " + order.zip + " " + order.city,
      "",
      "Popis / poznámka:",
      order.message || "(neuvedeno)"
    ].join("\n")
  });

  // Potvrzení záměrně neobsahuje žádný volný text od odesílatele,
  // aby přes formulář nešel rozesílat spam na cizí adresy.
  try {
    MailApp.sendEmail({
      to: order.email,
      replyTo: OWNER_EMAIL,
      name: "Seply.cz",
      subject: "Potvrzení objednávky – Seply.cz",
      body: [
        "Dobrý den,",
        "",
        "děkuji za objednávku, v pořádku jsem ji přijal.",
        "",
        "Služba:    " + order.service,
        "Spotřebič: " + order.appliance,
        "",
        "Ozvu se vám a domluvíme termín.",
        "",
        "Lukáš Plojhar",
        "Seply.cz – servis a montáž plynových zařízení",
        "+420 702 870 350",
        "",
        "Pokud jste si nic neobjednávali, tento e-mail prosím ignorujte."
      ].join("\n")
    });
  } catch (error) {
    // Objednávka už dorazila, takže ji kvůli potvrzení nehlásíme jako neúspěšnou.
    console.error(error);
  }

  return reply({ ok: true });
}

function withinLimits(email) {
  const props = PropertiesService.getScriptProperties();
  const today = Utilities.formatDate(new Date(), "Europe/Prague", "yyyy-MM-dd");
  const count = props.getProperty("day") === today ? Number(props.getProperty("count")) : 0;

  const cache = CacheService.getScriptCache();
  const key = "mail:" + email.toLowerCase();
  const perEmail = Number(cache.get(key)) || 0;

  if (count >= MAX_PER_DAY || perEmail >= MAX_PER_EMAIL_HOUR) return false;

  props.setProperties({ day: today, count: String(count + 1) });
  cache.put(key, String(perEmail + 1), 3600);
  return true;
}

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Spustit jednou ručně v editoru: povolí odesílání a pošle zkušební e-mail. */
function testEmail() {
  MailApp.sendEmail(OWNER_EMAIL, "Zkouška – Seply.cz", "Odesílání objednávek funguje.");
}
