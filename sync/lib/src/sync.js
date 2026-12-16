"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hashDays = hashDays;
exports.kyivDate = kyivDate;
exports.nearDays = nearDays;
exports.summarize = summarize;
exports.runSync = runSync;
const crypto_1 = require("crypto");
const model_1 = require("./model");
const regions_1 = require("./regions");
const STATE_KEY = 'internal/state.json';
function hashDays(days) {
    return (0, crypto_1.createHash)('sha256').update(JSON.stringify(days)).digest('hex').slice(0, 16);
}
function kyivDate(now, addDays = 0) {
    const d = new Date(now.getTime() + addDays * 86_400_000);
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(d); // YYYY-MM-DD
}
function nearDays(days, now) {
    const want = new Set([kyivDate(now), kyivDate(now, 1)]);
    return days.filter((d) => want.has(d.date));
}
function fmt(min) {
    return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}
function summarize(days, now) {
    const today = kyivDate(now);
    return days
        .filter((d) => d.outages !== null)
        .map((d) => {
        const label = d.date === today ? 'Сьогодні' : 'Завтра';
        const o = d.outages;
        return o.length === 0 ? `${label}: без відключень` : `${label}: ${o.map(([a, b]) => `${fmt(a)}–${fmt(b)}`).join(', ')}`;
    })
        .join('\n');
}
async function pool(items, limit, fn) {
    let i = 0;
    const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (i < items.length)
            await fn(items[i++]);
    });
    await Promise.all(workers);
}
/**
 * Один цикл синхронізації. Ідемпотентний: якщо нічого не змінилось — нічого не пише і не шле.
 * Саме тут зосереджена «енергоефективність»: телефони не опитують нічого, поки сервер не скаже.
 */
async function runSync(sources, store, notifier, now = new Date()) {
    const state = (await store.getJson(STATE_KEY)) ?? {};
    const regions = new Map();
    const result = { checked: 0, downloaded: 0, changed: 0, errors: [] };
    for (const src of sources) {
        let listed;
        try {
            listed = await src.listGroups();
        }
        catch (e) {
            result.errors.push(`${src.id}: list failed: ${e.message}`);
            continue;
        }
        for (const g of listed) {
            const r = regions.get(g.region) ?? { id: g.region, name: g.regionName, operator: regions_1.OPERATORS[g.region]?.operator ?? '', lookupUrl: regions_1.OPERATORS[g.region]?.lookupUrl, groups: [] };
            if (!r.groups.includes(g.group))
                r.groups.push(g.group);
            regions.set(g.region, r);
        }
        result.checked += listed.length;
        const todo = listed.filter((g) => state[(0, model_1.scheduleKey)(g.region, g.group)]?.version !== g.version);
        await pool(todo, 8, async (g) => {
            const key = (0, model_1.scheduleKey)(g.region, g.group);
            try {
                const sched = await src.fetchGroup(g);
                result.downloaded++;
                const hash = hashDays(sched.days);
                const near = nearDays(sched.days, now);
                const nearHash = hashDays(near);
                const prev = state[key];
                if (!prev || prev.hash !== hash) {
                    const full = { ...sched, hash };
                    await store.putJson(`schedules/${key}.json`, full, 300);
                    result.changed++;
                    if (prev) {
                        await notifier.scheduleChanged(g.region, g.group, hash);
                        if (prev.nearHash !== nearHash)
                            await notifier.nearScheduleChanged(g.region, g.group, summarize(near, now), hash);
                    }
                }
                state[key] = { version: g.version, hash, nearHash };
            }
            catch (e) {
                result.errors.push(`${key}: ${e.message}`);
            }
        });
    }
    const sortGroups = (a, b) => a.localeCompare(b, 'uk', { numeric: true });
    const catalog = {
        version: 1,
        generatedAt: now.toISOString(),
        regions: [...regions.values()].map((r) => ({ ...r, groups: r.groups.sort(sortGroups) })).sort((a, b) => a.name.localeCompare(b.name, 'uk')),
        hashes: Object.fromEntries(Object.entries(state).map(([k, v]) => [k, v.hash])),
    };
    await store.putJson('catalog.json', catalog, 300);
    await store.putJson(STATE_KEY, state, 0);
    return result;
}
//# sourceMappingURL=sync.js.map