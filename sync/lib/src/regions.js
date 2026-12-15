"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OPERATORS = void 0;
/**
 * Довідник операторів. Посилання — офіційні сторінки пошуку черги за адресою.
 * Перевіряйте їх перед релізом: обленерго іноді змінюють адреси сторінок.
 */
exports.OPERATORS = {
    kyiv: { operator: 'ДТЕК Київські електромережі (YASNO)', lookupUrl: 'https://static.yasno.ua/kyiv/outages' },
    kyiv_oblast: { operator: 'ДТЕК Київські регіональні електромережі', lookupUrl: 'https://www.dtek-krem.com.ua/ua/shutdowns' },
    dnipro_dtek: { operator: 'ДТЕК Дніпровські електромережі', lookupUrl: 'https://www.dtek-dnem.com.ua/ua/shutdowns' },
    dnipro_cek: { operator: 'ЦЕК', lookupUrl: 'https://static.yasno.ua/dnipro/outages' },
    odesa: { operator: 'ДТЕК Одеські електромережі', lookupUrl: 'https://www.dtek-oem.com.ua/ua/shutdowns' },
    cherkasy: { operator: 'Черкасиобленерго', lookupUrl: 'https://cherkasyoblenergo.com/off' },
    chernihiv: { operator: 'Чернігівобленерго', lookupUrl: 'https://interruptions.energy.cn.ua' },
    ivano_frankivsk: { operator: 'Прикарпаттяобленерго', lookupUrl: 'https://svitlo.oe.if.ua' },
    kharkiv: { operator: 'Харківобленерго', lookupUrl: 'https://oblenergo.kharkiv.ua' },
    khmelnytskyi: { operator: 'Хмельницькобленерго', lookupUrl: 'https://hoe.com.ua/shutdown/queue' },
    kirovohrad: { operator: 'Кіровоградобленерго', lookupUrl: 'https://kiroe.com.ua/electricity-blackout' },
    lviv: { operator: 'Львівобленерго', lookupUrl: 'https://poweron.loe.lviv.ua' },
    poltava: { operator: 'Полтаваобленерго', lookupUrl: 'https://www.poe.pl.ua/disconnection/power-outages/' },
    rivne: { operator: 'Рівнеобленерго', lookupUrl: 'https://www.roe.vsei.ua/disconnections' },
    sumy: { operator: 'Сумиобленерго', lookupUrl: 'https://www.soe.com.ua/consumers/shutdowns' },
    ternopil: { operator: 'Тернопільобленерго', lookupUrl: 'https://poweron.toe.com.ua' },
    vinnytsia: { operator: 'Вінницяобленерго', lookupUrl: 'https://www.voe.com.ua/disconnection/detailed' },
    volyn: { operator: 'Волиньобленерго', lookupUrl: 'https://energy.volyn.ua/cherga/' },
    zakarpattia: { operator: 'Закарпаттяобленерго', lookupUrl: 'https://outage.zakarpat.energy/schedule_queues' },
    zaporizhzhia: { operator: 'Запоріжжяобленерго', lookupUrl: 'https://www.zoe.com.ua/outage/' },
    zhytomyr: { operator: 'Житомиробленерго', lookupUrl: 'https://www.ztoe.com.ua/unhooking-search.php' },
    // Регіони без відкритого машиночитного джерела на сьогодні — додати адаптер у sources/
    mykolaiv: { operator: 'Миколаївобленерго', lookupUrl: 'https://off.energy.mk.ua' },
    chernivtsi: { operator: 'Чернівціобленерго', lookupUrl: 'https://oblenergo.cv.ua/shutdowns-search/' },
    kherson: { operator: 'Херсонобленерго' },
    donetsk: { operator: 'ДТЕК Донецькі електромережі', lookupUrl: 'https://www.dtek-dem.com.ua/ua/shutdowns' },
};
//# sourceMappingURL=regions.js.map