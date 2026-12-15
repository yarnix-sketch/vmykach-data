"use strict";
/**
 * Нормалізована модель графіка, яку бачить мобільний додаток.
 * Однакова для всіх джерел, тож додатку байдуже, звідки дані.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.scheduleKey = scheduleKey;
exports.topicFor = topicFor;
function scheduleKey(region, group) {
    return `${region}/${group}`;
}
/** Ім'я FCM-топіка. Дозволені символи [a-zA-Z0-9-_.~%]. */
function topicFor(region, group, kind) {
    const g = group.replace(/[^a-zA-Z0-9]/g, '-');
    return `${kind === 'data' ? 'd' : 'a'}_${region}_${g}`;
}
//# sourceMappingURL=model.js.map