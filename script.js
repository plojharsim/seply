function toggleMenu() {
    const menu = document.getElementById('nav-list');
    menu.classList.toggle('show');
}

document.getElementById("year").textContent = new Date().getFullYear();

/* Status pracovní doby v hlavičce (pracovní dny 8:00–17:00, čas Europe/Prague) */
const WORK_HOURS = { open: 8, close: 17 };
const FIXED_HOLIDAYS = ["1-1", "5-1", "8-5", "5-7", "6-7", "28-9", "28-10", "17-11", "24-12", "25-12", "26-12"]; // den-měsíc

/* Dovolená: od–do včetně (rok, měsíc, den). Po skončení se upozornění samo přestane zobrazovat. */
const VACATION = {
    enabled: true,
    from: [2026, 12, 19],
    to: [2027, 1, 3],
    text: "Od 19. 12. 2026 do 3. 1. 2027 mám dovolenou. Objednávky vyřídím po návratu."
};

function isOnVacation(date) {
    if (!VACATION.enabled) return false;
    const from = Date.UTC(VACATION.from[0], VACATION.from[1] - 1, VACATION.from[2]);
    const to = Date.UTC(VACATION.to[0], VACATION.to[1] - 1, VACATION.to[2]);
    return date.getTime() >= from && date.getTime() <= to;
}

const OPEN_DAY_LABELS = ["v neděli", "v pondělí", "v úterý", "ve středu", "ve čtvrtek", "v pátek", "v sobotu"];

function easterSunday(year) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100;
    const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(Date.UTC(year, month - 1, day));
}

function isWorkingDay(date) { // date = UTC půlnoc dne v pražském kalendáři
    const weekday = date.getUTCDay();
    if (weekday === 0 || weekday === 6) return false;
    if (isOnVacation(date)) return false;
    const y = date.getUTCFullYear();
    if (FIXED_HOLIDAYS.includes(date.getUTCDate() + "-" + (date.getUTCMonth() + 1))) return false;
    const easter = easterSunday(y).getTime();
    const day = 24 * 60 * 60 * 1000;
    return date.getTime() !== easter - 2 * day && date.getTime() !== easter + day; // Velký pátek, Velikonoční pondělí
}

function pragueNow() {
    const parts = {};
    new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Prague", year: "numeric", month: "numeric", day: "numeric",
        hour: "numeric", minute: "numeric", hourCycle: "h23"
    }).formatToParts(new Date()).forEach(p => { parts[p.type] = parseInt(p.value, 10); });
    return {
        date: new Date(Date.UTC(parts.year, parts.month - 1, parts.day)),
        hour: parts.hour + parts.minute / 60
    };
}

function getWorkStatus() {
    const now = pragueNow();
    const working = isWorkingDay(now.date);
    if (working && now.hour >= WORK_HOURS.open && now.hour < WORK_HOURS.close) {
        return { open: true, text: "Právě pracuji", detail: "do " + WORK_HOURS.close + ":00" };
    }
    let next = new Date(now.date), offset = 0;
    if (working && now.hour < WORK_HOURS.open) {
        offset = 0;
    } else {
        do { next.setUTCDate(next.getUTCDate() + 1); offset++; } while (!isWorkingDay(next));
    }
    const when = offset === 0 ? "dnes"
        : offset === 1 ? "zítra"
        : offset < 7 ? OPEN_DAY_LABELS[next.getUTCDay()]
        : next.getUTCDate() + ". " + (next.getUTCMonth() + 1) + ".";
    return { open: false, text: "Právě nepracuji", detail: "začínám " + when + " v " + WORK_HOURS.open + ":00" };
}

function renderWorkStatus() {
    const header = document.querySelector("header");
    if (!header) return;
    let bar = document.getElementById("work-status");
    if (!bar) {
        bar = document.createElement("a");
        bar.id = "work-status";
        bar.href = "kontakt";
        header.insertBefore(bar, header.firstChild);
    }
    const status = getWorkStatus();
    bar.className = "work-status " + (status.open ? "is-open" : "is-closed");
    bar.innerHTML = '<span class="work-status-dot"></span><strong>' + status.text + '</strong><span class="work-status-detail"> · ' + status.detail + '</span>';
}

renderWorkStatus();
setInterval(renderWorkStatus, 60 * 1000);

function renderVacationNotice() {
    if (!VACATION.enabled) return;
    const today = pragueNow().date;
    const to = Date.UTC(VACATION.to[0], VACATION.to[1] - 1, VACATION.to[2]);
    if (today.getTime() > to) return; // dovolená už skončila

    const pageHeader = document.querySelector("header");
    if (!pageHeader || !pageHeader.parentNode) return;

    const notice = document.createElement("section");
    notice.className = "vacation-notice";
    notice.innerHTML = "<strong>Upozornění:</strong> " + VACATION.text;
    pageHeader.parentNode.insertBefore(notice, pageHeader);
}

renderVacationNotice();
