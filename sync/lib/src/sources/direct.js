"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.defaultProviders = exports.OverlaySource = exports.YasnoProvider = exports.LoeProvider = void 0;
exports.parseLoeHtml = parseLoeHtml;
exports.yasnoDay = yasnoDay;
exports.parseYasno = parseYasno;
exports.overlayDays = overlayDays;
/**
 * Графіки напряму від операторів (сьогодні й завтра) поверх тижня зі «Світлобота».
 * Офіційні дані з'являються тут на кілька хвилин раніше; якщо оператор недоступний,
 * лишаються дані «Світлобота», тож запасне джерело працює автоматично.
 *
 *  - Львівобленерго: api.loe.lviv.ua/api/menu_items/238 (сьогодні), /256 (завтра) — текст «Група 1.1. Електроенергії немає з 10:00 до 13:00.»
 *  - YASNO (ДТЕК Київські електромережі): app.yasno.ua/.../regions/25/dsos/902/planned-outages — слоти у хвилинах.
 */
const crypto_1 = require("crypto");
const sync_1 = require("../sync");
const svitlobot_1 = require("./svitlobot");
const jsonFetcher = async (url) => {
    const res = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'vmykach-sync/1.0' }, signal: AbortSignal.timeout(20000) });
    if (!res.ok)
        throw new Error(`HTTP ${res.status} for ${url}`);
    return res.json();
};
// ───────────── Львівобленерго ─────────────
const htmlText = (s) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
/** Розбір тексту графіка Львівобленерго. Повертає null, якщо графік не опубліковано (порожній rawHtml). */
function parseLoeHtml(raw) {
    if (!raw || !raw.trim())
        return null;
    const lines = [...raw.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map((m) => htmlText(m[1]));
    let date = null;
    let updatedAt = null;
    const groups = new Map();
    for (const l of lines) {
        const d = /відключень на (\d{2})\.(\d{2})\.(\d{4})/.exec(l);
        if (d) {
            date = `${d[3]}-${d[2]}-${d[1]}`;
            continue;
        }
        const u = /станом на (\d{1,2}):(\d{2}) (\d{2})\.(\d{2})\.(\d{4})/.exec(l);
        if (u) {
            updatedAt = `${u[5]}-${u[4]}-${u[3]}T${u[1].padStart(2, '0')}:${u[2]}:00+02:00`;
            continue;
        }
        const g = /^Група (\d+\.\d+)\.?\s*(.*)$/.exec(l);
        if (!g)
            continue;
        const intervals = [];
        for (const m of g[2].matchAll(/з (\d{1,2}:\d{2}) до (\d{1,2}:\d{2})/g)) {
            const a = (0, svitlobot_1.hhmmToMin)(m[1]);
            let b = (0, svitlobot_1.hhmmToMin)(m[2]);
            if (b === 0 && a > 0)
                b = 1440;
            intervals.push([a, b]);
        }
        if (intervals.length === 0 && !/Електроенергія є/i.test(g[2])) {
            throw new Error(`LOE: unknown line "${l}"`); // невідомий формат — краще лишити Світлобот, ніж показати хибне «світло є»
        }
        groups.set(g[1], (0, svitlobot_1.normalizeIntervals)(intervals));
    }
    if (!date || groups.size === 0)
        throw new Error('LOE: no date or groups in schedule');
    return { date, updatedAt, groups };
}
class LoeProvider {
    fetcher;
    region = 'lviv';
    constructor(fetcher = jsonFetcher) {
        this.fetcher = fetcher;
    }
    async fetch() {
        const groups = new Map();
        let updatedAt = '';
        for (const id of [238, 256]) {
            const item = (await this.fetcher(`https://api.loe.lviv.ua/api/menu_items/${id}`));
            const p = parseLoeHtml(item.rawHtml ?? '');
            if (!p)
                continue;
            if (p.updatedAt)
                updatedAt = later(p.updatedAt, updatedAt);
            for (const [g, iv] of p.groups) {
                const m = groups.get(g) ?? new Map();
                m.set(p.date, iv);
                groups.set(g, m);
            }
        }
        return { region: this.region, source: { name: 'Львівобленерго', url: 'https://poweron.loe.lviv.ua' }, updatedAt, groups };
    }
}
exports.LoeProvider = LoeProvider;
/** Слоти YASNO → інтервали. Для «чекаємо графік» та аварійних відключень повертає null (лишаємо Світлобот). */
function yasnoDay(d) {
    const date = (0, sync_1.kyivDate)(new Date(d.date));
    switch (d.status) {
        case 'ScheduleApplies':
            return { date, outages: (0, svitlobot_1.normalizeIntervals)((d.slots ?? []).filter((s) => s.type === 'Definite').map((s) => [s.start, s.end])) };
        case 'NoOutages':
            return { date, outages: [] };
        default:
            return { date, outages: null };
    }
}
function parseYasno(j) {
    const groups = new Map();
    let updatedAt = '';
    for (const [g, v] of Object.entries(j)) {
        if (!/^\d+\.\d+$/.test(g))
            continue;
        const m = new Map();
        for (const d of [v.today, v.tomorrow]) {
            if (!d?.date)
                continue;
            const r = yasnoDay(d);
            m.set(r.date, r.outages);
        }
        groups.set(g, m);
        if (v.updatedOn)
            updatedAt = later(v.updatedOn, updatedAt);
    }
    return { updatedAt, groups };
}
class YasnoProvider {
    region;
    regionId;
    dsoId;
    fetcher;
    constructor(region, regionId, dsoId, fetcher = jsonFetcher) {
        this.region = region;
        this.regionId = regionId;
        this.dsoId = dsoId;
        this.fetcher = fetcher;
    }
    async fetch() {
        const j = (await this.fetcher(`https://app.yasno.ua/api/blackout-service/public/shutdowns/regions/${this.regionId}/dsos/${this.dsoId}/planned-outages`));
        const { updatedAt, groups } = parseYasno(j);
        if (groups.size === 0)
            throw new Error('YASNO: no groups');
        return { region: this.region, source: { name: 'YASNO (ДТЕК)', url: 'https://yasno.ua' }, updatedAt, groups };
    }
}
exports.YasnoProvider = YasnoProvider;
// ───────────── Накладання на Світлобот ─────────────
/** Офіційний день перекриває день Світлобота з тією ж датою, але лише якщо він опублікований (не null). */
function overlayDays(base, direct) {
    if (!direct)
        return { days: base, used: false };
    let used = false;
    const days = base.map((d) => {
        const o = direct.get(d.date);
        if (o === undefined || o === null)
            return d;
        used = true;
        return { date: d.date, outages: o };
    });
    // завтра може бути вже у оператора, але ще не у Світлобота (якщо тижневий файл його не містить)
    for (const [date, o] of direct) {
        if (o !== null && !days.some((d) => d.date === date)) {
            days.push({ date, outages: o });
            used = true;
        }
    }
    days.sort((a, b) => a.date.localeCompare(b.date));
    return { days, used };
}
/** Пізніша з двох ISO-міток (з різними часовими поясами). */
function later(a, b) {
    const ta = Date.parse(a), tb = Date.parse(b);
    if (Number.isNaN(ta))
        return b;
    if (Number.isNaN(tb))
        return a;
    return new Date(Math.max(ta, tb)).toISOString();
}
const digest = (v) => (0, crypto_1.createHash)('sha1').update(JSON.stringify(v)).digest('hex').slice(0, 12);
class OverlaySource {
    base;
    providers;
    log;
    id;
    feeds = new Map();
    constructor(base, providers, log = console.log) {
        this.base = base;
        this.providers = providers;
        this.log = log;
        this.id = `${base.id}+direct`;
    }
    async listGroups() {
        this.feeds.clear();
        await Promise.all(this.providers.map(async (p) => {
            try {
                this.feeds.set(p.region, await p.fetch());
            }
            catch (e) {
                this.log(`direct ${p.region} failed, using Світлобот only: ${e.message}`);
            }
        }));
        const listed = await this.base.listGroups();
        return listed.map((g) => {
            const f = this.feeds.get(g.region)?.groups.get(g.group);
            if (!f)
                return g;
            return { ...g, version: `${g.version}|${digest([...f])}` };
        });
    }
    async fetchGroup(g) {
        const base = await this.base.fetchGroup({ ...g, version: g.version.split('|')[0] });
        const feed = this.feeds.get(g.region);
        const { days, used } = overlayDays(base.days, feed?.groups.get(g.group));
        if (!used || !feed)
            return base;
        return {
            ...base,
            days,
            sourceUpdatedAt: later(feed.updatedAt, base.sourceUpdatedAt),
            source: feed.source,
        };
    }
}
exports.OverlaySource = OverlaySource;
const defaultProviders = () => [new LoeProvider(), new YasnoProvider('kyiv', 25, 902)];
exports.defaultProviders = defaultProviders;
//# sourceMappingURL=direct.js.map