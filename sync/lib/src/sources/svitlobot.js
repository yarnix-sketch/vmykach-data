"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SvitlobotSource = void 0;
exports.hhmmToMin = hhmmToMin;
exports.normalizeIntervals = normalizeIntervals;
exports.convertDays = convertDays;
const types_1 = require("./types");
const BASE = 'https://raw.githubusercontent.com/Svitlobot-official/timetables/main/';
function hhmmToMin(s) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
    if (!m)
        throw new Error(`Bad time "${s}"`);
    const v = Number(m[1]) * 60 + Number(m[2]);
    if (v < 0 || v > 1440)
        throw new Error(`Time out of range "${s}"`);
    return v;
}
/** Сортує, відкидає порожні та зливає інтервали, що перекриваються або стикуються. */
function normalizeIntervals(list) {
    const sorted = list.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
    const out = [];
    for (const [a, b] of sorted) {
        const last = out[out.length - 1];
        if (last && a <= last[1])
            last[1] = Math.max(last[1], b);
        else
            out.push([a, b]);
    }
    return out;
}
function convertDays(days) {
    return days.map((d) => ({
        date: d.date,
        outages: d.outages === null
            ? null
            : normalizeIntervals(d.outages.map(([s, e]) => {
                const a = hhmmToMin(s);
                let b = hhmmToMin(e);
                if (b === 0 && a > 0)
                    b = 1440; // "22:00"–"00:00" означає до кінця доби
                return [a, b];
            })),
    }));
}
class SvitlobotSource {
    fetcher;
    id = 'svitlobot';
    files = new Map();
    constructor(fetcher = types_1.defaultFetcher) {
        this.fetcher = fetcher;
    }
    async listGroups() {
        const idx = (await this.fetcher(BASE + 'index.json'));
        return idx.groups.map((g) => {
            this.files.set(`${g.region}/${g.group}`, g.file);
            return { region: g.region, regionName: g.region_name, group: g.group, version: g.updated_at };
        });
    }
    async fetchGroup(g) {
        const file = this.files.get(`${g.region}/${g.group}`) ?? `${g.region}/${g.group}.json`;
        const raw = (await this.fetcher(BASE + file));
        return {
            region: g.region,
            group: g.group,
            sourceUpdatedAt: raw.source_updated_at ?? raw.updated_at,
            source: { name: 'Світлобот', url: 'https://svitlobot.in.ua' },
            days: convertDays(raw.days),
        };
    }
}
exports.SvitlobotSource = SvitlobotSource;
//# sourceMappingURL=svitlobot.js.map