"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Безкоштовний режим: запускається з GitHub Actions у публічному репозиторії даних.
 *   node lib/src/github.js <data-dir>
 * Пише JSON-и в <data-dir> (їх потім комітить workflow, а додаток качає з raw.githubusercontent.com)
 * і шле push через Firebase Cloud Messaging, якщо задано FIREBASE_SERVICE_ACCOUNT.
 */
const app_1 = require("firebase-admin/app");
const fs_1 = require("fs");
const path = __importStar(require("path"));
const messaging_1 = require("firebase-admin/messaging");
const firebase_fcm_1 = require("./firebase-fcm");
const svitlobot_1 = require("./sources/svitlobot");
const direct_1 = require("./sources/direct");
const storage_1 = require("./storage");
const sync_1 = require("./sync");
/** Не перезаписує файл, якщо змінилась лише мітка часу — інакше git комітив би кожен запуск. */
class QuietStore extends storage_1.LocalStore {
    root;
    constructor(root) {
        super(root);
        this.root = root;
    }
    async putJson(key, value) {
        const strip = (v) => JSON.stringify(v, (k, x) => (k === 'generatedAt' ? undefined : x));
        const prev = await this.getJson(key);
        if (prev !== null && strip(prev) === strip(value))
            return;
        await super.putJson(key, value);
        // Копія з хешем в імені: нова адреса для кожної версії, тож CDN GitHub (кеш 5 хв) не віддасть стару.
        const m = /^schedules\/(.+)\.json$/.exec(key);
        const hash = value.hash;
        if (m && hash) {
            const dir = path.join(this.root, 'v', m[1]);
            await fs_1.promises.rm(dir, { recursive: true, force: true });
            await super.putJson(`v/${m[1]}/${hash}.json`, value);
        }
    }
}
class QueueNotifier {
    items = [];
    async scheduleChanged(region, group, hash) { this.items.push({ kind: 'data', region, group, hash }); }
    async nearScheduleChanged(region, group, summary, hash) {
        this.items.push({ kind: 'alert', region, group, summary, hash });
    }
}
const logOnly = {
    async scheduleChanged(r, g, h) { console.log('[dry data push]', r, g, h); },
    async nearScheduleChanged(r, g, s) { console.log('[dry alert push]', r, g, s.replace(/\n/g, ' | ')); },
};
/** Дозаписати версійні копії, яких ще немає (наприклад, одразу після оновлення синхронізатора). */
async function ensureVersioned(dir) {
    const base = path.join(dir, 'schedules');
    let regions = [];
    try {
        regions = await fs_1.promises.readdir(base);
    }
    catch {
        return;
    }
    for (const r of regions) {
        for (const f of await fs_1.promises.readdir(path.join(base, r))) {
            if (!f.endsWith('.json'))
                continue;
            const g = f.slice(0, -5);
            const body = await fs_1.promises.readFile(path.join(base, r, f), 'utf8');
            const hash = JSON.parse(body).hash;
            if (!hash)
                continue;
            const vdir = path.join(dir, 'v', r, g);
            const target = path.join(vdir, `${hash}.json`);
            try {
                await fs_1.promises.access(target);
                continue;
            }
            catch { /* немає — створюємо */ }
            await fs_1.promises.rm(vdir, { recursive: true, force: true });
            await fs_1.promises.mkdir(vdir, { recursive: true });
            await fs_1.promises.writeFile(target, body);
        }
    }
}
function initFcm() {
    const sa = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!sa || !sa.trim().startsWith('{'))
        return false;
    (0, app_1.initializeApp)({ credential: (0, app_1.cert)(JSON.parse(sa)) });
    return true;
}
/** node github.js --send <queue.json>: надіслати push-і з черги (після того як дані вже на GitHub). */
async function sendQueued(file) {
    let items = [];
    try {
        items = JSON.parse(await fs_1.promises.readFile(file, 'utf8'));
    }
    catch {
        return;
    }
    if (items.length === 0)
        return;
    const n = initFcm() ? new firebase_fcm_1.FcmNotifier() : logOnly;
    for (const it of items) {
        try {
            if (it.kind === 'data')
                await n.scheduleChanged(it.region, it.group, it.hash ?? '');
            else
                await n.nearScheduleChanged(it.region, it.group, it.summary ?? '', it.hash);
        }
        catch (e) {
            console.error('push failed', it.region, it.group, e);
        }
    }
    await fs_1.promises.rm(file, { force: true });
    console.log(`sent ${items.length} queued push(es)`);
}
async function main() {
    if (process.argv[2] === '--send')
        return sendQueued(process.argv[3] ?? 'push-queue.json');
    const dir = process.argv[2] ?? './data';
    const queueFile = process.env.PUSH_QUEUE;
    let notifier = logOnly;
    if (initFcm()) {
        // Перевірка ключа без реальної відправки (dryRun): одразу видно, якщо секрет зіпсований.
        await (0, messaging_1.getMessaging)().send({ topic: 'healthcheck', data: { ping: '1' } }, true);
        console.log('FCM enabled, credentials OK');
        notifier = queueFile ? new QueueNotifier() : new firebase_fcm_1.FcmNotifier();
    }
    else {
        console.log('FIREBASE_SERVICE_ACCOUNT not set: push disabled (dry run)');
    }
    // Львів і Київ — напряму від операторів, решта і запасний варіант — Світлобот
    const source = process.env.NO_DIRECT ? new svitlobot_1.SvitlobotSource() : new direct_1.OverlaySource(new svitlobot_1.SvitlobotSource(), (0, direct_1.defaultProviders)());
    const res = await (0, sync_1.runSync)([source], new QuietStore(dir), notifier);
    await ensureVersioned(dir);
    if (queueFile && notifier instanceof QueueNotifier && notifier.items.length) {
        let prev = [];
        try {
            prev = JSON.parse(await fs_1.promises.readFile(queueFile, 'utf8'));
        }
        catch { /* немає черги */ }
        await fs_1.promises.writeFile(queueFile, JSON.stringify([...prev, ...notifier.items]));
    }
    console.log(JSON.stringify({ ...res, queued: notifier instanceof QueueNotifier ? notifier.items.length : 0, errors: res.errors.slice(0, 20) }));
    if (res.checked === 0)
        process.exitCode = 1;
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
//# sourceMappingURL=github.js.map