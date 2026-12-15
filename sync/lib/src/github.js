"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
/**
 * Безкоштовний режим: запускається з GitHub Actions у публічному репозиторії даних.
 *   node lib/src/github.js <data-dir>
 * Пише JSON-и в <data-dir> (їх потім комітить workflow, а додаток качає з raw.githubusercontent.com)
 * і шле push через Firebase Cloud Messaging, якщо задано FIREBASE_SERVICE_ACCOUNT.
 */
const app_1 = require("firebase-admin/app");
const messaging_1 = require("firebase-admin/messaging");
const firebase_fcm_1 = require("./firebase-fcm");
const svitlobot_1 = require("./sources/svitlobot");
const storage_1 = require("./storage");
const sync_1 = require("./sync");
/** Не перезаписує файл, якщо змінилась лише мітка часу — інакше git комітив би кожен запуск. */
class QuietStore extends storage_1.LocalStore {
    async putJson(key, value) {
        const strip = (v) => JSON.stringify(v, (k, x) => (k === 'generatedAt' ? undefined : x));
        const prev = await this.getJson(key);
        if (prev !== null && strip(prev) === strip(value))
            return;
        await super.putJson(key, value);
    }
}
const logOnly = {
    async scheduleChanged(r, g, h) { console.log('[dry data push]', r, g, h); },
    async nearScheduleChanged(r, g, s) { console.log('[dry alert push]', r, g, s.replace(/\n/g, ' | ')); },
};
async function main() {
    const dir = process.argv[2] ?? './data';
    let notifier = logOnly;
    const sa = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (sa && sa.trim().startsWith('{')) {
        (0, app_1.initializeApp)({ credential: (0, app_1.cert)(JSON.parse(sa)) });
        notifier = new firebase_fcm_1.FcmNotifier();
        // Перевірка ключа без реальної відправки (dryRun): одразу видно, якщо секрет зіпсований.
        await (0, messaging_1.getMessaging)().send({ topic: 'healthcheck', data: { ping: '1' } }, true);
        console.log('FCM enabled, credentials OK');
    }
    else {
        console.log('FIREBASE_SERVICE_ACCOUNT not set: push disabled (dry run)');
    }
    const res = await (0, sync_1.runSync)([new svitlobot_1.SvitlobotSource()], new QuietStore(dir), notifier);
    console.log(JSON.stringify({ ...res, errors: res.errors.slice(0, 20) }));
    if (res.checked === 0)
        process.exitCode = 1;
}
main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
//# sourceMappingURL=github.js.map