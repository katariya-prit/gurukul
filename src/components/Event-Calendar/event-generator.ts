import { getUpcomingFestivals, getPanchangam, Observer } from "@ishubhamx/panchangam-js";

export type EventItem = { title: string; category: "event" | "tithi" };

// Ahmedabad. Gujarati calendar "amanta" chhe.
const observer = new Observer(23.0225, 72.5714, 53);
const IST = 330;

// Fakt aa mukhya tahevar dekhashe (library nu naam -> calendar nu naam).
// Nana masik vrat (Vinayaka Chaturthi, Pradosham vagere) nahi dekhay.
const FESTIVALS: Record<string, string> = {
    "Makar Sankranti (Thai Pongal)": "Makar Sankranti / Uttarayan",
    "Vasant Panchami (Shri Panchami)": "Vasant Panchami",
    "Maha Shivaratri": "Maha Shivaratri",
    "Holika Dahan": "Holika Dahan",
    "Holi (Rangwali / Dhulandi)": "Holi / Dhuleti",
    "Ugadi / Gudi Padwa": "Gudi Padwa",
    "Cheti Chand (Jhulelal Jayanti)": "Cheti Chand",
    "Rama Navami": "Ram Navami",
    "Hanuman Jayanti": "Hanuman Jayanti",
    "Akshaya Tritiya": "Akshaya Tritiya",
    "Jagannath Rathyatra": "Rath Yatra",
    "Guru Purnima": "Guru Purnima",
    "Nag Panchami": "Nag Panchami",
    "Raksha Bandhan": "Raksha Bandhan",
    "Janmashtami (Smarta)": "Janmashtami",
    "Ganesh Chaturthi": "Ganesh Chaturthi",
    "Anant Chaturdashi": "Anant Chaturdashi",
    "Navaratri Ghatasthapana": "Navratri Starts",
    "Vijaya Dashami (Dussehra)": "Dussehra",
    "Sharad Purnima": "Sharad Purnima",
    "Dhanteras (Dhanatrayodashi)": "Dhanteras",
    "Naraka Chaturdashi (Choti Diwali)": "Kali Chaudas",
    "Diwali (Lakshmi Puja)": "Diwali",
    "Bali Pratipada": "Nutan Varsh (New Year)",
    "Bhai Dooj (Yama Dwitiya)": "Bhai Dooj",
    "Tulasi Vivah": "Tulsi Vivah",
    "Kartik Purnima / Dev Diwali": "Dev Diwali",
    "Gita Jayanti": "Gita Jayanti",
};

const pad = (n: number) => String(n).padStart(2, "0");
const cache = new Map<string, Record<string, EventItem>>();

// Koi pan varsh / mahina ni event jate calculate thay chhe.
export function getMonthEvents(year: number, month: number): Record<string, EventItem> {
    const key = `${year}-${pad(month + 1)}`;
    const cached = cache.get(key);
    if (cached) return cached;

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const found: Record<string, { events: Set<string>; tithis: Set<string> }> = {};
    const add = (date: string, type: "events" | "tithis", title: string) => {
        if (!date.startsWith(key)) return;
        found[date] ??= { events: new Set(), tithis: new Set() };
        found[date][type].add(title);
    };

    // Mukhya tahevar ane Ekadashi
    const festivals = getUpcomingFestivals({
        date: new Date(Date.UTC(year, month, 1)),
        days: daysInMonth,
        observer,
        timezoneOffset: IST,
        calendarType: "amanta",
    });
    const hasGanesh = festivals.some((f) => f.name === "Ganesh Chaturthi");
    for (const f of festivals) {
        const date = new Date(f.date.getTime() + IST * 60_000).toISOString().slice(0, 10);
        // Library koik varshe Ganesh Chaturthi ne "Vinayaka Chaturthi" kahe chhe
        const name = !hasGanesh && f.name === "Vinayaka Chaturthi" && f.masa === "Bhadrapada" ? "Ganesh Chaturthi" : f.name;
        if (f.category === "ekadashi") add(date, "tithis", name.replace(/ \(.*\)/, ""));
        else if (FESTIVALS[name]) add(date, "events", FESTIVALS[name]);
    }

    // Bhai Dooj be divas aave to chhello divas j rakho
    const bhaiDooj = Object.keys(found).filter((d) => found[d].events.has("Bhai Dooj")).sort();
    for (const d of bhaiDooj.slice(0, -1)) found[d].events.delete("Bhai Dooj");

    for (let day = 1; day <= daysInMonth; day++) {
        const date = `${key}-${pad(day)}`;
        const p = getPanchangam(new Date(Date.UTC(year, month, day, 6, 30)), observer, {
            timezoneOffset: IST,
            calendarType: "amanta",
        });
        const masa = `${p.masa.isAdhika ? "Adhik " : ""}${p.masa.name}`;
        if (p.tithi === 14) add(date, "tithis", `Poonam (${masa})`);
        if (p.tithi === 29) add(date, "tithis", `Amas (${masa})`);

        // Rashtriya tahevar (darek varshe same tarikh)
        if (month === 0 && day === 26) add(date, "events", "Republic Day");
        if (month === 7 && day === 15) add(date, "events", "Independence Day");
        if (month === 9 && day === 2) add(date, "events", "Gandhi Jayanti");
    }

    const result: Record<string, EventItem> = {};
    for (const [date, { events, tithis }] of Object.entries(found)) {
        if (!events.size && !tithis.size) continue;
        result[date] = {
            title: [...events, ...tithis].join(" / "),
            category: events.size ? "event" : "tithi",
        };
    }

    cache.set(key, result);
    return result;
}