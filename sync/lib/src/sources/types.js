"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.defaultFetcher = void 0;
const defaultFetcher = async (url) => {
    const res = await fetch(url, { headers: { 'user-agent': 'vmykach-sync/1.0' } });
    if (!res.ok)
        throw new Error(`HTTP ${res.status} for ${url}`);
    return res.json();
};
exports.defaultFetcher = defaultFetcher;
//# sourceMappingURL=types.js.map