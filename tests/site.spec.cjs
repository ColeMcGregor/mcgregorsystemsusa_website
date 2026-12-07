const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

/* McGregor Systems LLC — website acceptance suite.
 * Replace tests/site.spec.cjs. Run with the existing playwright.config.cjs.
 * 125 retained criteria are identified by their original A–O IDs (N01 removed).
 * 12 new FAQ criteria are identified by P01–P12 (137 total).
 * Formspree is always intercepted; no real inquiry is sent.
 */

const ROOT = '/index.html';
const CONTACT = '/contact.html';
const FAQ = '/faq.html';
const STUDIO = '/studio/index.html';
const PROJECTS = '/studio/projects/index.html';
const PROD = 'https://mcgregorsystemsusa.com';
const production = Boolean(process.env.SITE_URL && new URL(process.env.SITE_URL).origin === PROD);
const pages = [ROOT, '/services.html', '/work.html', '/process.html', '/government.html', '/about.html', FAQ, CONTACT, '/legal.html', '/404.html', STUDIO, '/studio/collaborators.html', PROJECTS, ...['arithmatic', 'skydiver', 'minotaur'].map(x => `/studio/projects/${x}.html`)];
const publicPages = pages.filter(x => x !== '/404.html');
const businessPages = pages.filter(x => !x.startsWith('/studio/'));
const projects = ['arithmatic', 'skydiver', 'minotaur'].map(x => `/studio/projects/${x}.html`);
const menu = [['Services', '/services.html'], ['Scope builder', ROOT + '#scope'], ['Work', '/work.html'], ['Process', '/process.html'], ['Government', '/government.html'], ['About', '/about.html'], ['FAQ', FAQ]];
const serviceLinks = [['Build custom software', 'custom-development'], ['Modernize existing software', 'existing-systems'], ['Integrate & maintain systems', 'integrations'], ['Create custom websites', 'business-websites']];
const capabilities = [['custom-development', 'pricing-software'], ['business-websites', 'pricing-websites'], ['integrations', 'pricing-integrations'], ['existing-systems', 'pricing-existing'], ['engineering-contracts', 'pricing-contracts'], ['ongoing-services', 'pricing-ongoing']];
const legal = ['privacy', 'terms', 'credits'];
const prices = { website: [400, 960, 2000], app: [800, 2000, 4800], both: [1200, 2960, 6800] };
const packages = { website: ['Single-page website', 'Essential business website', 'Professional website'], app: ['Starter software tool', 'Custom application', 'Full application'] };
const sizes = ['small', 'medium', 'large'];
const extras = { booking: 'Booking or scheduling', roles: 'User accounts & roles', integration: 'External system integration', reporting: 'Reports and exports', payments: 'Online payments', automation: 'Workflow automation' };
const portfolio = ['ras-systems', 'eldvatten', 'arith-matic'];
const widths = [1920, 1536, 1280, 1024, 981, 980, 768, 390, 320];
const money = n => '$' + n.toLocaleString('en-US');
const form = p => p.locator('#project-inquiry');
const details = p => p.locator('#contact-project-details');
const submit = p => form(p).getByRole('button', { name: /send inquiry/i });
const status = p => p.locator('#contact-form-status');
const dialog = p => p.locator('#process-info-dialog');
const marquee = p => p.locator('.technology-marquee-viewport');
const originalTech = p => p.locator('.technology-marquee-list:not([aria-hidden]) a');
const timeoutLong = () => test.setTimeout(180000);

// Default-deny live Formspree traffic even when a test forgets its own mock.
test.beforeEach(async ({ context }) => {
    await context.route('https://formspree.io/**', route => route.abort());
});

function normalized(path) {
    return path.replace(/\/index\.html$/, '/');
}

async function ready(page) {
    await page.waitForLoadState('load');

    if (!new URL(page.url()).pathname.startsWith('/studio/')) {
        await expect(page.locator('#navbar')).toBeAttached();
    }

    await expect(page.locator('main').first()).toBeAttached();

    await expect.poll(
        () => page.evaluate(() => {
            const stylesheets = Array.from(
                document.querySelectorAll('link[rel="stylesheet"]')
            );

            return stylesheets.length > 0 &&
                stylesheets.every(link => link.sheet !== null);
        }),
        {
            message: `Stylesheet readiness: ${page.url()}`
        }
    ).toBeTruthy();

    await page.evaluate(async () => {
        await document.fonts.ready;

        await new Promise(resolve => {
            requestAnimationFrame(() => {
                requestAnimationFrame(resolve);
            });
        });
    });
}

async function visit(page, path) {
    const previous = new URL(page.url());
    const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
    const current = new URL(page.url());

    if (response) {
        expect(response.ok(), `GET ${path}: ${response.status()}`).toBeTruthy();
    } else {
        const target = new URL(path, previous.href);
        const sameDocument = previous.origin === target.origin &&
            previous.pathname === target.pathname &&
            previous.search === target.search &&
            previous.hash !== target.hash;

        expect(sameDocument, `No document response for ${path}`).toBeTruthy();
        expect(current.href).toBe(target.href);
    }

    await ready(page);
    return response;
}

async function destination(page, path) {
    const target = new URL(path, page.url());
    await expect.poll(() => {
        const u = new URL(page.url());
        return normalized(u.pathname) + u.hash;
    }).toBe(normalized(target.pathname) + target.hash);
    await ready(page);
    if (target.hash)
        await expect(page.locator(`[id=${JSON.stringify(decodeURIComponent(target.hash.slice(1)))}]`)).toBeVisible();
}

async function follow(page, locator, path) {
    await locator.click();
    await destination(page, path);
}

async function linkTo(page, path, within = page.locator('main')) {
    const links = within.locator('a[href]');
    const target = new URL(path, page.url());
    const index = await links.evaluateAll((nodes, t) => nodes.findIndex(a => {
        const u = new URL(a.href);
        return u.origin === t.origin && u.pathname.replace(/\/index\.html$/, '/') === t.pathname.replace(/\/index\.html$/, '/') && u.hash === t.hash;
    }), { origin: target.origin, pathname: target.pathname, hash: target.hash });
    expect(index, `Link to ${path} from ${page.url()}`).toBeGreaterThanOrEqual(0);
    return links.nth(index);
}

async function navigate(page, path, within) {
    await follow(page, await linkTo(page, path, within), path);
}

async function anchorClear(page, id) {
    await expect.poll(
        () => page.evaluate(id => {
            const el = document.getElementById(id);
            const nav = document.querySelector('#navbar');

            if (!el) {
                return false;
            }

            const targetTop = el.getBoundingClientRect().top;
            const navBottom = nav?.getBoundingClientRect().bottom || 0;

            return targetTop >= navBottom - 2 &&
                targetTop < innerHeight;
        }, id),
        {
            message: `Anchor clearance: ${page.url()} — #${id}`
        }
    ).toBeTruthy();
}

// Observe native scrolling without changing the browser's scroll position.
async function settledAnchor(page, id) {
    let baseline = null;
    let stableSince = 0;

    await expect.poll(async () => {
        const state = await page.evaluate(id => {
            const el = document.getElementById(id);
            const nav = document.querySelector('#navbar');
            if (!el) return null;
            return {
                scrollY: window.scrollY,
                top: el.getBoundingClientRect().top,
                navBottom: nav?.getBoundingClientRect().bottom || 0,
                viewport: innerHeight,
                hash: location.hash,
                time: performance.now()
            };
        }, id);

        if (!state || state.hash !== '#' + id ||
            state.top < state.navBottom - 2 || state.top >= state.viewport) {
            baseline = null;
            return `Anchor not clear: ${JSON.stringify(state)}`;
        }

        if (!baseline ||
            Math.abs(state.scrollY - baseline.scrollY) > 1 ||
            Math.abs(state.top - baseline.top) > 1 ||
            Math.abs(state.navBottom - baseline.navBottom) > 1) {
            baseline = state;
            stableSince = state.time;
        }

        if (state.time - stableSince >= 200) return 'settled';
        return `Anchor still settling: ${JSON.stringify(state)}`;
    }, {
        message: `Stable anchor clearance: ${page.url()} — #${id}`,
        intervals: [50, 100, 100, 100]
    }).toBe('settled');
}

async function choose(page, group, value) {
    const b = page.locator(`[data-scope-group="${group}"] [data-value="${value}"]`);
    await b.click();
    await expect(b).toHaveAttribute('aria-pressed', 'true');
}

async function selectScope(page, kind = 'both', size = 'large', features = []) {
    await choose(page, 'kind', kind);
    await choose(page, 'size', size);
    for (const x of features)
        await page.locator(`.scope-checks input[value="${x}"]`).check();
}

async function transfer(page, kind = 'both', size = 'large', features = ['booking', 'reporting']) {
    await visit(page, ROOT + '#scope');
    await selectScope(page, kind, size, features);
    await follow(page, page.locator('#useScope'), CONTACT + '#project-inquiry');
}

async function fillInquiry(page, { phone = '', description = 'Synthetic browser acceptance inquiry.', service = 'Custom software' } = {}) {
    await page.locator('#contact-first-name').fill('Browser');
    await page.locator('#contact-last-name').fill('Test');
    await page.locator('#contact-email').fill('browser.test@example.com');
    if (phone)
        await page.locator('#contact-phone').fill(phone);
    if (service !== null)
        await page.locator('#contact-service').selectOption(service);
    if (description !== null)
        await details(page).fill(description);
}

async function mockFormspree(page, handler) {
    const calls = [];
    await page.route('https://formspree.io/**', async (route) => {
        calls.push(route.request());
        if (handler)
            await handler(route, calls.length);
        else
            await success(route);
    });
    return calls;
}

async function success(route) {
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' });
}

async function reject(route) {
    await route.fulfill({ status: 422, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":"Synthetic rejection"}' });
}

async function expectSuccess(page) {
    await expect(status(page)).toHaveAttribute('data-state', 'success');
    await expect(submit(page)).toBeEnabled();
}

async function expectFailure(page) {
    await expect(status(page)).toHaveAttribute('data-state', 'error');
    await expect(submit(page)).toBeEnabled();
}

async function noOverflow(page) {
    const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth
    }));

    if (dimensions.content > dimensions.viewport + 2) {
        const overflowing = await page.evaluate(() => {
            const viewport = document.documentElement.clientWidth;

            return Array.from(document.querySelectorAll('body *'))
                .map(el => {
                    const rect = el.getBoundingClientRect();

                    return {
                        tag: el.tagName.toLowerCase(),
                        id: el.id || null,
                        className: el.getAttribute('class'),
                        left: Math.round(rect.left),
                        right: Math.round(rect.right),
                        width: Math.round(rect.width)
                    };
                })
                .filter(el => el.right > viewport + 2)
                .sort((a, b) => b.right - a.right)
                .slice(0, 15);
        });

        expect(
            dimensions.content,
            `Horizontal overflow at ${page.url()} (${dimensions.viewport}px)\n` +
            `Overflowing elements:\n${JSON.stringify(overflowing, null, 2)}`
        ).toBeLessThanOrEqual(dimensions.viewport + 2);
    }
}

async function contained(locator, pad = 0) {
    const b = await locator.boundingBox();
    expect(b).not.toBeNull();
    const width = await locator.page().evaluate(() => document.documentElement.clientWidth);
    expect(b.x).toBeGreaterThanOrEqual(pad - 2);
    expect(b.x + b.width).toBeLessThanOrEqual(width - pad + 2);
}

async function illustration(page) {
    const img = page.locator('.home-services-illustration');
    const copy = page.locator('.home-services .home-section-copy');
    await contained(img, 20);
    const a = await img.boundingBox(), b = await copy.boundingBox();
    const width = await page.evaluate(() => innerWidth);
    if (width > 720)
        expect(a.x + a.width).toBeLessThanOrEqual(b.x + 2);
    else
        expect(a.y + a.height).toBeLessThanOrEqual(b.y + 2);
}

// Color contrast is an accepted exception to the automated audit.
async function audit(page) {
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).disableRules(['color-contrast']).analyze();
    expect(result.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.map(n => n.target) })), `Accessibility: ${page.url()}`).toEqual([]);
}

function gallery(page, id) {
    return page.locator(`#${id} [data-work-carousel]`);
}

async function slideState(g, prefix, index, count) {
    const slides = g.locator(`[data-${prefix}-slide]`);
    const active = slides.nth(index);
    await expect(g.locator(`[data-${prefix}-slide]:not([hidden])`)).toHaveCount(1);
    await expect(active).toBeVisible();
    await expect(g.locator(`[data-${prefix}-count]`)).toHaveText(`${index + 1} / ${count}`);
    const caption = await active.getAttribute('data-caption') || await active.getAttribute('alt') || 'Project image';
    await expect(g.locator(`[data-${prefix}-caption]`)).toHaveText(caption);
}

async function exerciseGallery(g, prefix = 'carousel', wrap = false) {
    const n = await g.locator(`[data-${prefix}-slide]`).count();
    expect(n).toBeGreaterThan(1);
    await slideState(g, prefix, 0, n);
    for (let i = 1; i < n; i++) {
        await g.locator(`[data-${prefix}-next]`).click();
        await slideState(g, prefix, i, n);
    }
    for (let i = n - 2; i >= 0; i--) {
        await g.locator(`[data-${prefix}-prev]`).click();
        await slideState(g, prefix, i, n);
    }
    if (wrap) {
        await g.locator(`[data-${prefix}-prev]`).click();
        await slideState(g, prefix, n - 1, n);
    }
}

async function openDialog(page, id) {
    const trigger = page.locator(`[data-process-dialog="${id}"]`);
    await trigger.click();
    await expect(dialog(page)).toBeVisible();
    return trigger;
}

async function closeDialog(page) {
    await dialog(page).locator('[data-close-dialog]').first().click();
    await expect(dialog(page)).toBeHidden();
}

async function dialogData(request) {
    const r = await request.get('/assets/js/data/process-dialogs.json');
    expect(r.ok()).toBeTruthy();
    return r.json();
}

async function checkDialogGroup(page, request, group) {
    await visit(page, '/process.html');
    const data = await dialogData(request);
    for (const entry of data[group]) {
        await test.step(entry.id, async () => {
            await openDialog(page, entry.id);
            await expect(page.locator('#process-dialog-heading')).toHaveText(entry.title);
            const body = page.locator('#process-dialog-content');
            const headings = { scoping: ['What this means', 'Why it matters', 'Examples', 'What you can tell us'], engagements: ['What this means', 'Examples', "This is probably what you're looking for if…", 'What happens next'], deliverables: ['What this is', entry.contentsHeading || 'What it typically includes', 'When you receive it'] }[group];
            for (const heading of headings)
                await expect(body.getByRole('heading', { name: heading, exact: true })).toBeVisible();
            const meaning = Array.isArray(entry.meaning) ? entry.meaning : [entry.meaning];
            for (const paragraph of meaning.filter(Boolean))
                await expect(body).toContainText(paragraph);
            await closeDialog(page);
        });
    }
}

async function imageFailures(page) {
    return page.locator('img').evaluateAll(async (nodes) => {
        return (await Promise.all(nodes.map(async (img) => {
            img.loading = 'eager';
            try {
                await img.decode();
            }
            catch {
            }
            return { url: img.currentSrc || img.src, ok: img.complete && img.naturalWidth > 0 };
        }))).filter(x => !x.ok);
    });
}

async function getSitemap(request) {
    const r = await request.get('/sitemap.xml');
    expect(r.ok()).toBeTruthy();
    const s = await r.text();
    return [...s.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/g)].map(m => new URL(m[1].trim()));
}

// A — Shared navigation and link integrity (8)
test.describe('A — Shared navigation @acceptance', () => {
    test('A01 @smoke primary navigation and active page', async ({ page }) => {
        for (const [name, path] of menu) {
            await visit(page, ROOT);
            await follow(page, page.locator('#navlinks').getByRole('link', { name, exact: true }), path);
            if (!path.includes('#'))
                await expect(page.locator('#navlinks [aria-current="page"]')).toHaveText(name);
        }
    });

    test('A02 @smoke business branding returns home', async ({ page }) => {
        await visit(page, '/government.html');
        await follow(page, page.locator('#navbar .brand'), ROOT);
    });

    test('A03 @smoke header inquiry CTA', async ({ page }) => {
        await visit(page, '/services.html');
        await follow(page, page.locator('.site-header-cta'), CONTACT);
        await expect(form(page)).toBeVisible();
    });

    test('A04 footer destinations', async ({ page }) => {
        timeoutLong();
        for (const path of new Set([...menu.map(x => x[1]), CONTACT, ...legal.map(x => '/legal.html#' + x)])) {
            await visit(page, ROOT);
            await navigate(page, path, page.locator('footer'));
        }
    });

    test('A05 @smoke mobile navigation', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await visit(page, ROOT);
        const toggle = page.locator('#mobileMenu');
        await expect(page.locator('#navlinks')).toBeHidden();
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await toggle.click();
        await expect(page.locator('#navlinks')).toBeHidden();
        await toggle.click();
        await follow(page, page.locator('#navlinks').getByRole('link', { name: 'Services', exact: true }), '/services.html');
        await expect(page.locator('#mobileMenu')).toHaveAttribute('aria-expanded', 'false');
    });

    test('A06 mobile menu dismissal and focus', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await visit(page, ROOT);
        const toggle = page.locator('#mobileMenu');
        await toggle.click();
        await page.locator('#navlinks a').first().focus();
        await page.keyboard.press('Escape');
        await expect(toggle).toBeFocused();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await toggle.click();
        await page.locator('#home-heading').click();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await toggle.click();
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.setViewportSize({ width: 390, height: 844 });
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });

    test('A07 back to top', async ({ page }) => {
        await visit(page, ROOT);
        const b = page.locator('#back-to-top');
        await expect(b).toHaveAttribute('aria-hidden', 'true');
        await page.evaluate(() => scrollTo(0, 1000));
        await expect(b).toHaveAttribute('aria-hidden', 'false');
        await b.click();
        await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThanOrEqual(2);
        await expect(b).toHaveAttribute('aria-hidden', 'true');
    });

    test('A08 recursive internal link and fragment audit', async ({ page, request }) => {
        timeoutLong();
        const map = new Map(), errors = [];
        for (const source of pages) {
            await visit(page, source);
            const links = await page.locator('a[href]').evaluateAll(nodes => nodes.map(a => ({ href: a.href, raw: a.getAttribute('href') })));
            for (const link of links) {
                if (!link.raw?.trim() || link.raw === '#') {
                    errors.push(`${source}: empty link`);
                    continue;
                }
                const u = new URL(link.href);
                if (u.origin !== new URL(page.url()).origin || !/^https?:$/.test(u.protocol))
                    continue;
                const key = u.pathname + u.search + u.hash;
                if (!map.has(key))
                    map.set(key, new Set());
                map.get(key).add(source);
            }
        }

        const cache = new Map();
        for (const [key, sources] of map) {
            const u = new URL(key, page.url());
            const resource = u.pathname + u.search;
            if (!cache.has(resource)) {
                const r = await request.get(resource);
                cache.set(resource, { ok: r.ok(), status: r.status(), html: await r.text() });
            }
            const r = cache.get(resource);
            if (!r.ok) {
                errors.push(`${key} (${r.status}) from ${[...sources]}`);
                continue;
            }
            if (u.hash) {
                const id = decodeURIComponent(u.hash.slice(1));
                const found = await page.evaluate(({ html, id }) => {
                    const d = new DOMParser().parseFromString(html, 'text/html');
                    return !!(d.getElementById(id) || d.getElementsByName(id).length);
                }, { html: r.html, id });
                if (!found)
                    errors.push(`${key}: missing fragment from ${[...sources]}`);
            }
        }
        expect(errors).toEqual([]);
    });
});

// B — Homepage visitor journeys (7)
test.describe('B — Homepage @acceptance', () => {
    test('B01 hero services anchor', async ({ page }) => {
        await visit(page, ROOT);
        await follow(page, page.locator('.home-hero-actions a[href="#services"]'), ROOT + '#services');
        await anchorClear(page, 'services');
    });

    test('B02 @smoke four service destinations', async ({ page }) => {
        for (const [label, id] of serviceLinks) {
            await visit(page, ROOT);
            await follow(page, page.locator('.home-service-list').getByRole('link', { name: label }), '/services.html#' + id);
            await anchorClear(page, id);
        }
    });

    test('B03 portfolio previews and titles', async ({ page }) => {
        for (const id of portfolio.slice(0, 2)) {
            for (const selector of ['.home-project-preview', '.home-project h3 a']) {
                await visit(page, ROOT);
                await follow(page, page.locator(`${selector}[href="work.html#${id}"]`), '/work.html#' + id);
            }
        }
    });

    test('B04 process invitations', async ({ page }) => {
        for (const section of ['#approach', '#why-us']) {
            await visit(page, ROOT);
            await navigate(page, '/process.html', page.locator(section));
        }
    });

    test('B05 government capabilities', async ({ page }) => {
        await visit(page, ROOT);
        await navigate(page, '/government.html', page.locator('#government'));
    });

    test('B06 homepage inquiry invitations', async ({ page }) => {
        for (const section of ['#home', '#contact']) {
            await visit(page, ROOT);
            await navigate(page, CONTACT, page.locator(section));
            await expect(form(page)).toBeVisible();
        }
    });

    test('B07 @smoke architecture diagram responsive containment', async ({ page }) => {
        for (const width of [1536, 1280, 1024, 390]) {
            await page.setViewportSize({ width, height: 850 });
            await visit(page, ROOT);
            await illustration(page);
        }
    });
});

// C — Services and pricing (9)
test.describe('C — Services and pricing @acceptance', () => {
    test('C01 capabilities introduction', async ({ page }) => {
        await visit(page, '/services.html');
        await navigate(page, '/services.html#capabilities');
        await anchorClear(page, 'capabilities');
    });

    test('C02 capability to matching pricing section', async ({ page }) => {
        await visit(page, '/services.html');
        for (const [id, target] of capabilities) {
            await navigate(page, '/services.html#' + target, page.locator('#' + id));
            await anchorClear(page, target);
        }
    });

    test('C03 @smoke six published package prices', async ({ page }) => {
        await visit(page, '/services.html');
        for (const kind of ['website', 'app'])
            for (const [i, size] of sizes.entries())
                await expect(page.locator(`[data-starting-price="${kind}"][data-package-size="${size}"]`)).toHaveText('Starting at ' + money(prices[kind][i]));
    });

    test('C04 hourly support rate', async ({ page }) => {
        await visit(page, '/services.html');
        await expect(page.locator('[data-hourly-rate]')).toHaveText('Hourly support: $80/hour');
    });

    test('C05 generated pricing notices', async ({ page }) => {
        await visit(page, '/services.html');
        const notices = page.locator('.service-pricing-notice');
        await expect(notices).toHaveCount(7);
        for (const n of await notices.all()) {
            await expect(n).toContainText('Preliminary pricing');
            await expect(n.locator('a')).toHaveAttribute('href', /legal\.html#terms$/);
        }
        await follow(page, notices.first().locator('a'), '/legal.html#terms');
    });

    test('C06 service-specific inquiry paths', async ({ page }) => {
        for (const id of ['pricing-integrations', 'pricing-existing', 'pricing-contracts', 'pricing-ongoing']) {
            await visit(page, '/services.html');
            await navigate(page, CONTACT, page.locator('#' + id));
            await expect(form(page)).toBeVisible();
        }
    });

    test('C07 contracting information journey', async ({ page }) => {
        await visit(page, '/services.html');
        await navigate(page, '/government.html', page.locator('#pricing-contracts'));
        await navigate(page, CONTACT);
    });

    test('C08 services to planner', async ({ page }) => {
        await visit(page, '/services.html');
        await navigate(page, ROOT + '#scope');
        await expect(page.locator('#useScope')).toBeEnabled();
    });

    test('C09 pricing to process', async ({ page }) => {
        await visit(page, '/services.html');
        await navigate(page, '/process.html', page.locator('#pricing-notes'));
    });
});

// D — Scope builder (9); one-shot transfer, not persistent drafts.
test.describe('D — Scope builder @acceptance', () => {
    test('D01 @smoke initial defaults', async ({ page }) => {
        await visit(page, ROOT);
        await expect(page.locator('#scopeTotal')).toHaveText('$960');
        await expect(page.locator('#scopeSummary')).toHaveText(packages.website[1]);
        await expect(page.locator('#scopeAddons')).toHaveText('None selected');
        await expect(page.locator('[data-scope-group="kind"] [aria-pressed="true"]')).toHaveAttribute('data-value', 'website');
        await expect(page.locator('[data-scope-group="size"] [aria-pressed="true"]')).toHaveAttribute('data-value', 'medium');
    });

    test('D02 @smoke nine pricing combinations and package labels', async ({ page }) => {
        await visit(page, ROOT);
        for (const kind of Object.keys(prices))
            for (const [i, size] of sizes.entries()) {
                await selectScope(page, kind, size);
                await expect(page.locator('#scopeTotal')).toHaveText(money(prices[kind][i]));
                await expect(page.locator('#scopeSummary')).toHaveText(kind === 'both' ? packages.website[i] + ' + ' + packages.app[i] : packages[kind][i]);
            }
    });

    test('D03 optional features do not change price', async ({ page }) => {
        await visit(page, ROOT);
        for (const [id, label] of Object.entries(extras)) {
            const box = page.locator(`.scope-checks input[value="${id}"]`);
            await box.check();
            await expect(page.locator('#scopeAddons')).toContainText(label);
            await expect(page.locator('#scopeTotal')).toHaveText('$960');
            await box.uncheck();
            await expect(page.locator('#scopeAddons')).toHaveText('None selected');
        }
    });

    test('D04 exclusive choice and accessibility state', async ({ page }) => {
        await visit(page, ROOT);
        await selectScope(page, 'both', 'large');
        for (const [group, value] of [['kind', 'both'], ['size', 'large']]) {
            const selected = page.locator(`[data-scope-group="${group}"] [aria-pressed="true"]`);
            await expect(selected).toHaveCount(1);
            await expect(selected).toHaveAttribute('data-value', value);
            await expect(selected).toHaveClass(/selected/);
        }
    });

    test('D05 @smoke transfer reaches dedicated inquiry', async ({ page }) => {
        await transfer(page);
        await expect(form(page)).toBeVisible();
        await expect(page.locator('#contact-service')).toHaveValue('Website and custom software');
    });

    test('D06 accurate summary for all project types', async ({ page }) => {
        for (const [kind, service] of [['website', 'Business website'], ['app', 'Custom software'], ['both', 'Website and custom software']]) {
            await transfer(page, kind, 'large', ['booking', 'reporting']);
            await expect(page.locator('#contact-service')).toHaveValue(service);
            const s = await details(page).inputValue();
            expect(s).toContain(money(prices[kind][2]));
            expect(s).toContain(extras.booking);
            expect(s).toContain(extras.reporting);
            expect(s).toContain('preliminary and nonbinding');
            expect(s).toContain(kind === 'both' ? packages.website[2] + ' + ' + packages.app[2] : packages[kind][2]);
        }
    });

    test('D07 revised: replace old summary while preserving existing field text', async ({ page }) => {
        await visit(page, ROOT);
        let seeded = false;
        await page.route('**/contact.html', async route => {
            const response = await route.fetch();
            const html = await response.text();

            // Seed the textarea in the HTML before the contact module initializes.
            const body = html.replace(
                /(<textarea\b[^>]*\bid=["']contact-project-details["'][^>]*>)[\s\S]*?(<\/textarea>)/i,
                (_, opening, closing) => {
                    seeded = true;
                    return opening + '[Project planner summary]\nOld estimate\n[/Project planner summary]\n\nVisitor-authored description.' + closing;
                }
            );
            await route.fulfill({ response, body });
        });
        await selectScope(page, 'both', 'large');
        await follow(page, page.locator('#useScope'), CONTACT + '#project-inquiry');
        expect(seeded, 'Existing inquiry text was seeded before initialization').toBeTruthy();
        await expect(details(page)).toHaveValue(/\$6,800/);
        const value = await details(page).inputValue();
        expect(value).toContain('Visitor-authored description.');
        expect(value).not.toContain('Old estimate');
        expect(value.match(/\[Project planner summary\]/g)).toHaveLength(1);
    });

    test('D08 transfer sends no request and consumes storage', async ({ page }) => {
        const calls = await mockFormspree(page);
        await transfer(page);
        await expect(details(page)).not.toHaveValue('');
        expect(calls).toHaveLength(0);
        expect(await page.evaluate(() => sessionStorage.getItem('projectScope'))).toBeNull();
    });

    test('D09 planner matches published service prices', async ({ page }) => {
        await visit(page, '/services.html');
        await expect(page.locator('[data-starting-price]').first()).toHaveText(/^Starting at \$/);
        const displayed = await page.locator('[data-starting-price]').evaluateAll(nodes => Object.fromEntries(nodes.map(n => [n.dataset.startingPrice + '/' + n.dataset.packageSize, n.textContent.trim().replace('Starting at ', '')])));
        await visit(page, ROOT);
        for (const kind of ['website', 'app'])
            for (const size of sizes) {
                await selectScope(page, kind, size);
                await expect(page.locator('#scopeTotal')).toHaveText(displayed[kind + '/' + size]);
            }
    });
});

// E — Contact form (12)
test.describe('E — Contact inquiries @acceptance', () => {
    test('E01 @smoke direct inquiry', async ({ page }) => {
        const calls = await mockFormspree(page);
        await visit(page, CONTACT);
        await fillInquiry(page);
        await submit(page).click();
        await expectSuccess(page);
        expect(calls).toHaveLength(1);
    });

    test('E02 @smoke planner-assisted inquiry', async ({ page }) => {
        const calls = await mockFormspree(page);
        await transfer(page);
        await fillInquiry(page, { service: null, description: null });
        await details(page).press('End');
        await details(page).fill((await details(page).inputValue()) + '\nAdditional requirements.');
        await submit(page).click();
        await expectSuccess(page);
        expect(calls[0].postData()).toContain('Additional requirements.');
        expect(calls[0].postData()).toContain('$6,800');
    });

    test('E03 required field validation', async ({ page }) => {
        const calls = await mockFormspree(page);
        await visit(page, CONTACT);
        for (const id of ['contact-first-name', 'contact-last-name', 'contact-email', 'contact-project-details']) {
            await fillInquiry(page);
            await page.locator('#' + id).fill('');
            await submit(page).click();
            expect(await page.locator('#' + id).evaluate(e => e.validity.valueMissing)).toBeTruthy();
            expect(calls).toHaveLength(0);
        }
    });

    test('E04 invalid email validation', async ({ page }) => {
        const calls = await mockFormspree(page);
        await visit(page, CONTACT);
        await fillInquiry(page);
        await page.locator('#contact-email').fill('invalid-email');
        await submit(page).click();
        expect(await page.locator('#contact-email').evaluate(e => e.validity.typeMismatch)).toBeTruthy();
        expect(calls).toHaveLength(0);
    });

    test('E05 optional phone may be omitted', async ({ page }) => {
        const calls = await mockFormspree(page);
        await visit(page, CONTACT);
        await fillInquiry(page);
        await expect(page.locator('#contact-phone')).toHaveValue('');
        await submit(page).click();
        await expectSuccess(page);
        expect(calls).toHaveLength(1);
    });

    test('E06 outgoing multipart inquiry payload', async ({ page }) => {
        const calls = await mockFormspree(page);
        await visit(page, CONTACT);
        await fillInquiry(page, { phone: '518-555-0100' });
        await submit(page).click();
        await expectSuccess(page);
        const r = calls[0];
        expect(r.method()).toBe('POST');
        expect(r.headers()['content-type']).toContain('multipart/form-data');
        for (const [name, value] of Object.entries({ first_name: 'Browser', last_name: 'Test', email: 'browser.test@example.com', phone: '518-555-0100', service: 'Custom software', project_details: 'Synthetic browser acceptance inquiry.' })) {
            expect(r.postData()).toContain(`name="${name}"`);
            expect(r.postData()).toContain(value);
        }
    });

    test('E07 pending submission prevents duplicate requests', async ({ page }) => {
        let release;
        const gate = new Promise(r => release = r);
        const calls = await mockFormspree(page, async (route) => {
            await gate;
            await success(route);
        });
        await visit(page, CONTACT);
        await fillInquiry(page);
        try {
            await submit(page).click();
            await expect(submit(page)).toBeDisabled();
            await expect(form(page)).toHaveAttribute('aria-busy', 'true');
            await form(page).evaluate(f => f.requestSubmit());
            await expect.poll(() => calls.length).toBe(1);
        }
        finally {
            release();
        }
        await expectSuccess(page);
        expect(calls).toHaveLength(1);
    });

    test('E08 successful submission clears form and feedback', async ({ page }) => {
        await mockFormspree(page);
        await visit(page, CONTACT);
        await fillInquiry(page, { phone: '518-555-0100' });
        await submit(page).click();
        await expectSuccess(page);
        for (const name of ['first_name', 'last_name', 'email', 'phone', 'service', 'project_details'])
            await expect(form(page).locator(`[name="${name}"]`)).toHaveValue('');
        await expect(form(page)).not.toHaveAttribute('aria-busy', 'true');
    });

    test('E09 server rejection preserves inquiry', async ({ page }) => {
        await mockFormspree(page, reject);
        await visit(page, CONTACT);
        await fillInquiry(page);
        await submit(page).click();
        await expectFailure(page);
        await expect(details(page)).toHaveValue('Synthetic browser acceptance inquiry.');
        await expect(page.locator('#contact-email')).toHaveValue('browser.test@example.com');
    });

    test('E10 network failure preserves inquiry', async ({ page }) => {
        await mockFormspree(page, r => r.abort('failed'));
        await visit(page, CONTACT);
        await fillInquiry(page);
        await submit(page).click();
        await expectFailure(page);
        await expect(details(page)).toHaveValue('Synthetic browser acceptance inquiry.');
    });

    test('E11 retry after failure', async ({ page }) => {
        const calls = await mockFormspree(page, (r, n) => n === 1 ? reject(r) : success(r));
        await visit(page, CONTACT);
        await fillInquiry(page);
        await submit(page).click();
        await expectFailure(page);
        await submit(page).click();
        await expectSuccess(page);
        expect(calls).toHaveLength(2);
    });

    test('E12 contact to planner', async ({ page }) => {
        await visit(page, CONTACT);
        await navigate(page, ROOT + '#scope');
        await expect(page.locator('#useScope')).toBeEnabled();
    });
});

// F — Selected Work (12)
test.describe('F — Portfolio @acceptance', () => {
    test('F01 project deep links', async ({ page }) => {
        timeoutLong();
        const ids = [...portfolio, 'healthcare-scheduler', 'wise-raven-studios'];

        // Each direct link must work on a fresh document load.
        for (const id of ids) {
            await test.step(`Direct navigation: #${id}`, async () => {
                await page.goto('about:blank');
                const response = await visit(page, '/work.html#' + id);
                expect(response, `Fresh document for #${id}`).not.toBeNull();
                await expect(page.locator('#' + id)).toBeVisible();
                await settledAnchor(page, id);
            });
        }

        // Retain the original sequence, including the reversal of direction.
        await page.goto('about:blank');
        await visit(page, '/work.html');
        for (const id of ids) {
            await test.step(`Same-document navigation: #${id}`, async () => {
                const response = await visit(page, '/work.html#' + id);
                expect(response, `Same-document fragment for #${id}`).toBeNull();
                await expect(page.locator('#' + id)).toBeVisible();
                await settledAnchor(page, id);
            });
        }
    });

    for (const [i, id] of portfolio.entries())
        test(`F0${i + 2} ${id} screenshot gallery`, async ({ page }) => {
            await visit(page, '/work.html');
            await exerciseGallery(gallery(page, id));
        });

    test('F05 wraparound in both directions', async ({ page }) => {
        await visit(page, '/work.html');
        const g = gallery(page, 'ras-systems');
        const n = await g.locator('[data-carousel-slide]').count();
        await g.locator('[data-carousel-prev]').click();
        await slideState(g, 'carousel', n - 1, n);
        await g.locator('[data-carousel-next]').click();
        await slideState(g, 'carousel', 0, n);
    });

    test('F06 carousel state is independent', async ({ page }) => {
        await visit(page, '/work.html');
        const [a, b, c] = portfolio.map(id => gallery(page, id));
        const before = await Promise.all([b, c].map(g => g.locator('[data-carousel-count]').textContent()));
        await a.locator('[data-carousel-next]').click();
        await expect(b.locator('[data-carousel-count]')).toHaveText(before[0]);
        await expect(c.locator('[data-carousel-count]')).toHaveText(before[1]);
    });

    test('F07 keyboard gallery navigation', async ({ page }) => {
        await visit(page, '/work.html');
        const g = gallery(page, 'ras-systems');
        const n = await g.locator('[data-carousel-slide]').count();
        await g.focus();
        await page.keyboard.press('ArrowRight');
        await slideState(g, 'carousel', 1, n);
        await page.keyboard.press('ArrowLeft');
        await slideState(g, 'carousel', 0, n);
    });

    test('F08 broken slide recovery', async ({ page }) => {
        await visit(page, '/work.html');
        const g = gallery(page, 'eldvatten');
        const n = await g.locator('[data-carousel-slide]').count();
        const url = await g.locator('img[data-carousel-slide]').first().evaluate(img => img.src);
        await page.route(url, r => r.abort());
        await page.reload();
        await ready(page);
        await g.locator('img[data-carousel-slide]').evaluateAll(nodes => nodes.forEach(n => n.loading = 'eager'));
        await expect(g.locator('[data-carousel-slide]')).toHaveCount(n - 1);
        await expect(g.locator('[data-carousel-count]')).toHaveText(`1 / ${n - 1}`);
        await g.locator('[data-carousel-next]').click();
        await slideState(g, 'carousel', 1, n - 1);
    });

    test('F09 all screenshots unavailable', async ({ page }) => {
        await visit(page, '/work.html');
        const g = gallery(page, 'eldvatten');
        const urls = await g.locator('img[data-carousel-slide]').evaluateAll(nodes => nodes.map(n => n.src));
        for (const url of urls)
            await page.route(url, r => r.abort());
        await page.reload();
        await ready(page);
        await g.locator('img[data-carousel-slide]').evaluateAll(nodes => nodes.forEach(n => n.loading = 'eager'));
        await expect(g.locator('[data-carousel-count]')).toHaveText('0 / 0');
        await expect(g.locator('[data-carousel-caption]')).toHaveText('Images unavailable');
        await expect(g.locator('[data-carousel-next]')).toBeDisabled();
        await expect(g.locator('[data-carousel-prev]')).toBeDisabled();
    });

    test('F10 expandable technical context independent', async ({ page }) => {
        await visit(page, '/work.html');
        const groups = page.locator('details.work-details');
        await expect(groups).toHaveCount(3);
        for (const g of await groups.all()) {
            await g.locator('summary').click();
            await expect(g).toHaveAttribute('open', '');
        }

        for (const g of await groups.all()) {
            await g.locator('summary').click();
            await expect(g).not.toHaveAttribute('open', '');
        }
    });

    test('F11 Arith-Matic project detail', async ({ page }) => {
        await visit(page, '/work.html');
        await navigate(page, projects[0], page.locator('#arith-matic'));
    });

    test('F12 Studio transition', async ({ page }) => {
        await visit(page, '/work.html');
        await navigate(page, STUDIO);
    });
});

// G — Development Process (10)
test.describe('G — Process explanations @acceptance', () => {
    test('G01 all nine scoping explanations', async ({ page, request }) => {
        timeoutLong();
        await checkDialogGroup(page, request, 'scoping');
    });

    test('G02 all four engagement explanations', async ({ page, request }) => {
        timeoutLong();
        await checkDialogGroup(page, request, 'engagements');
    });

    test('G03 all thirteen deliverables', async ({ page, request }) => {
        timeoutLong();
        await checkDialogGroup(page, request, 'deliverables');
    });

    test('G04 dismissal methods', async ({ page }) => {
        await visit(page, '/process.html');
        for (const method of ['close', 'done', 'escape', 'backdrop']) {
            await openDialog(page, 'scope-goals');
            if (method === 'close')
                await dialog(page).locator('[data-close-dialog]').first().click();
            if (method === 'done')
                await dialog(page).locator('[data-close-dialog]').last().click();
            if (method === 'escape')
                await page.keyboard.press('Escape');
            if (method === 'backdrop') {
                const b = await dialog(page).boundingBox();
                const x = b.x > 4 ? 2 : b.x + b.width + 2;
                await page.mouse.click(x, 2);
            }
            await expect(dialog(page)).toBeHidden();
        }
    });

    test('G05 focus restored', async ({ page }) => {
        await visit(page, '/process.html');
        const t = await openDialog(page, 'scope-goals');
        await page.keyboard.press('Escape');
        await expect(t).toBeFocused();
    });

    test('G06 explanation replaces previous content', async ({ page }) => {
        await visit(page, '/process.html');
        await openDialog(page, 'scope-goals');
        await closeDialog(page);
        await openDialog(page, 'engagement-new');
        await expect(page.locator('#process-dialog-heading')).toHaveText('New development');
        await expect(page.locator('#process-dialog-content').getByRole('heading', { name: 'Why it matters' })).toHaveCount(0);
    });

    test('G07 dialog scroll position resets', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 600 });
        await visit(page, '/process.html');
        await openDialog(page, 'scope-goals');
        const scroller = dialog(page).locator('.process-scope-dialog-content');
        await scroller.evaluate(el => el.scrollTop = el.scrollHeight);
        await expect.poll(() => scroller.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
        await closeDialog(page);
        await openDialog(page, 'scope-features');
        await expect.poll(() => scroller.evaluate(el => el.scrollTop)).toBe(0);
    });

    test('G08 unavailable JSON feedback', async ({ page }) => {
        await page.route('**/process-dialogs.json', r => r.fulfill({ status: 503, body: 'Unavailable' }));
        await visit(page, '/process.html');
        await page.locator('[data-process-dialog="scope-goals"]').click();
        await expect(page.locator('.process-dialog-error')).toBeVisible();
        await expect(dialog(page)).toBeHidden();
    });

    test('G09 recover after temporary JSON failure', async ({ page }) => {
        await page.route('**/process-dialogs.json', r => r.abort());
        await visit(page, '/process.html');
        await page.locator('[data-process-dialog="scope-goals"]').click();
        await expect(page.locator('.process-dialog-error')).toBeVisible();
        await page.unroute('**/process-dialogs.json');
        await openDialog(page, 'scope-goals');
        await expect(page.locator('.process-dialog-error')).toHaveCount(0);
    });

    test('G10 HTML and JSON mapping integrity', async ({ page, request }) => {
        await visit(page, '/process.html');
        const data = await dialogData(request);
        const ids = Object.values(data).flat().map(x => x.id);
        const triggers = await page.locator('[data-process-dialog]').evaluateAll(nodes => nodes.map(n => n.dataset.processDialog));
        expect(ids).toHaveLength(26);
        expect(new Set(ids).size).toBe(26);
        expect(triggers.sort()).toEqual(ids.sort());
    });
});

// H — Technology marquee (10)
const technologyURLs = ['developer.mozilla.org/en-US/docs/Web/JavaScript', 'docs.python.org/3/', 'docs.oracle.com/en/java/', 'learn.microsoft.com/en-us/dotnet/csharp/', 'en.cppreference.com/w/cpp', 'kotlinlang.org/docs/home.html', 'developer.mozilla.org/en-US/docs/Web/HTML', 'developer.mozilla.org/en-US/docs/Web/CSS', 'docs.djangoproject.com/', 'fastapi.tiangolo.com/', 'postgresql.org/docs/', 'sqlite.org/docs.html', 'docs.docker.com/', 'git-scm.com/doc', 'docs.aws.amazon.com/', 'developer.android.com/docs', 'firebase.google.com/docs', 'dev.epicgames.com/documentation/en-us/unreal-engine/', 'docs.unity3d.com/', 'help.perforce.com/helix-core/server-apps/p4v/current/index.html'];

async function scrollPosition(page) {
    return marquee(page).evaluate(el => el.scrollLeft);
}

async function prepareMarquee(page) {
    await visit(page, ROOT);
    await marquee(page).scrollIntoViewIfNeeded();
}

async function dragMarquee(page) {
    const link = originalTech(page).first();
    await link.scrollIntoViewIfNeeded();
    const b = await link.boundingBox();
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.move(x, y);
    const before = await scrollPosition(page);
    await page.mouse.down();
    await page.mouse.move(x + 100, y, { steps: 10 });
    await page.mouse.up();
    return before;
}

test.describe('H — Technology marquee @acceptance', () => {
    test('H01 all twenty documentation destinations', async ({ page }) => {
        await prepareMarquee(page);
        await expect(originalTech(page)).toHaveCount(20);
        const links = await originalTech(page).evaluateAll(nodes => nodes.map(a => a.href));
        for (const [i, url] of technologyURLs.entries())
            expect(links[i]).toContain(url);
    });

    test('H02 automatic movement', async ({ page }) => {
        await prepareMarquee(page);
        await page.mouse.move(1, 1);
        const before = await scrollPosition(page);
        await expect.poll(() => scrollPosition(page)).not.toBe(before);
    });

    test('H03 loop normalization continues movement', async ({ page }) => {
        await prepareMarquee(page);
        await page.mouse.move(1, 1);
        await marquee(page).evaluate(el => {
            const w = el.querySelector('.technology-marquee-list:not([aria-hidden])').getBoundingClientRect().width;
            el.scrollLeft = 2 * w + 10;
        });
        await expect.poll(() => marquee(page).evaluate(el => {
            const w = el.querySelector('.technology-marquee-list:not([aria-hidden])').getBoundingClientRect().width;
            return el.scrollLeft >= w - 2 && el.scrollLeft < 2 * w + 2;
        })).toBeTruthy();
        const before = await scrollPosition(page);
        await expect.poll(() => scrollPosition(page)).not.toBe(before);
    });

    test('H04 hover pauses and resumes', async ({ page }) => {
        await prepareMarquee(page);
        await marquee(page).hover();
        const before = await scrollPosition(page);
        await page.waitForTimeout(350);
        expect(await scrollPosition(page)).toBe(before);
        await page.mouse.move(1, 1);
        await expect.poll(() => scrollPosition(page)).not.toBe(before);
    });

    test('H05 drag changes horizontal position', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await prepareMarquee(page);
        const viewport = marquee(page);
        await viewport.hover();
        await viewport.evaluate(el => {
            const w = el.querySelector('.technology-marquee-list:not([aria-hidden])').getBoundingClientRect().width;
            el.scrollLeft = w + 200;
        });
        const before = await scrollPosition(page);
        const b = await viewport.boundingBox();
        const x = b.x + b.width / 2, y = b.y + b.height / 2;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x - 100, y, { steps: 10 });
        await expect(page.locator('.technology-marquee')).toHaveClass(/technology-marquee--dragging/);
        await page.mouse.up();
        await expect(page.locator('.technology-marquee')).not.toHaveClass(/technology-marquee--dragging/);
        expect(await scrollPosition(page)).toBeGreaterThan(before + 50);
    });

    test('H06 drag does not open documentation', async ({ page, context }) => {
        await prepareMarquee(page);
        const count = context.pages().length;
        await dragMarquee(page);
        await page.waitForTimeout(250);
        expect(context.pages()).toHaveLength(count);
        expect(new URL(page.url()).pathname).toBe(ROOT);
    });

    test('H07 ordinary click opens correct new tab', async ({ page, context }) => {
        await context.route('https://developer.mozilla.org/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><title>Mock documentation</title></html>' }));
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await prepareMarquee(page);
        const link = originalTech(page).first();
        const expected = await link.getAttribute('href');
        const [popup] = await Promise.all([page.waitForEvent('popup'), link.click()]);
        await popup.waitForLoadState('domcontentloaded');
        expect(popup.url()).toBe(expected);
        await popup.close();
    });

    test('H08 keyboard-accessible original links only', async ({ page }) => {
        await prepareMarquee(page);
        const duplicates = page.locator('.technology-marquee-list[aria-hidden="true"] a');
        await expect(duplicates).toHaveCount(40);
        expect(await duplicates.evaluateAll(nodes => nodes.every(n => n.tabIndex === -1))).toBeTruthy();
        await marquee(page).focus();
        await page.keyboard.press('Tab');
        await expect(originalTech(page).first()).toBeFocused();
    });

    test('H09 reduced motion stops animation', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await prepareMarquee(page);
        const original = page.locator('.technology-marquee-list:not([aria-hidden])');
        await expect(original).toHaveCSS('flex-wrap', 'wrap');
        const duplicates = page.locator('.technology-marquee-list[aria-hidden="true"]');
        await expect(duplicates).toHaveCount(2);
        for (const duplicate of await duplicates.all())
            await expect(duplicate).toBeHidden();
        await expect(originalTech(page)).toHaveCount(20);
        for (const link of await originalTech(page).all())
            await expect(link).toBeVisible();
        await page.mouse.move(1, 1);
        const before = await scrollPosition(page);
        expect(before).toBe(0);
        await page.waitForTimeout(350);
        expect(await scrollPosition(page)).toBe(before);
    });

    test('H10 missing icon retains text and link', async ({ page }) => {
        await page.route('**/technologies/javascript-original.svg', r => r.abort());
        await prepareMarquee(page);
        const link = originalTech(page).first();
        await expect(link).toContainText('JavaScript');
        await expect(link.locator('img')).toBeHidden();
        await expect(link).toHaveAttribute('href', /JavaScript$/);
    });
});

// I — Government and About (4)
test.describe('I — Business research @acceptance', () => {
    test('I01 government capability anchor', async ({ page }) => {
        await visit(page, '/government.html');
        await navigate(page, '/government.html#capabilities');
        await anchorClear(page, 'capabilities');
    });

    test('I02 contracting research to inquiry', async ({ page }) => {
        await visit(page, '/government.html');
        await navigate(page, '/work.html');
        await page.goBack();
        await destination(page, '/government.html');
        await navigate(page, '/process.html');
        await page.goBack();
        await destination(page, '/government.html');
        await navigate(page, CONTACT);
        await expect(form(page)).toBeVisible();
    });

    test('I03 founder research links', async ({ page }) => {
        for (const target of ['/work.html', '/government.html']) {
            await visit(page, '/about.html');
            await navigate(page, target);
        }
    });

    test('I04 About to independent development', async ({ page }) => {
        await visit(page, '/about.html');
        await navigate(page, STUDIO);
    });
});

// J — Wise Raven Studios (11)
test.describe('J — Wise Raven Studios @acceptance', () => {
    test('J01 @smoke business to Studio', async ({ page }) => {
        await visit(page, '/work.html');
        await navigate(page, STUDIO);
        await expect(page.getByRole('heading', { name: 'Wise Raven Studios', exact: true })).toBeVisible();
    });

    test('J02 Studio navigation destinations', async ({ page }) => {
        for (const path of [STUDIO + '#about', PROJECTS, '/studio/collaborators.html']) {
            await visit(page, STUDIO);
            await navigate(page, path, page.locator('header'));
        }
        await visit(page, '/studio/collaborators.html');
        await navigate(page, STUDIO, page.locator('header'));
    });

    test('J03 @smoke project directory discovery', async ({ page }) => {
        for (const path of projects) {
            await visit(page, PROJECTS);
            await navigate(page, path);
        }
    });

    test('J04 project overview anchors', async ({ page }) => {
        for (const path of projects) {
            await visit(page, path);
            await navigate(page, path + '#overview');
        }
    });

    test('J05 project to directory', async ({ page }) => {
        for (const path of projects) {
            await visit(page, path);
            await navigate(page, PROJECTS);
        }
    });

    test('J06 nested Studio navigation', async ({ page }) => {
        timeoutLong();
        for (const path of projects) {
            for (const target of [STUDIO, STUDIO + '#about', '/studio/collaborators.html']) {
                await visit(page, path);
                await navigate(page, target, page.locator('header'));
            }
        }
    });

    test('J07 business return links at every depth', async ({ page }) => {
        timeoutLong();
        for (const path of pages.filter(p => p.startsWith('/studio/'))) {
            for (const section of ['header', 'footer']) {
                await visit(page, path);
                await navigate(page, ROOT, page.locator(section));
            }
        }
    });

    test('J08 Studio contact links at every depth', async ({ page }) => {
        timeoutLong();
        for (const path of pages.filter(p => p.startsWith('/studio/'))) {
            await visit(page, path);
            await navigate(page, CONTACT, page.locator('footer'));
            await expect(form(page)).toBeVisible();
        }
    });

    test('J09 collaborator inquiry', async ({ page }) => {
        await visit(page, STUDIO);
        await navigate(page, '/studio/collaborators.html');
        await navigate(page, CONTACT);
        await expect(form(page)).toBeVisible();
    });

    test('J10 Arith-Matic Studio gallery', async ({ page }) => {
        await visit(page, projects[0]);
        const g = page.locator('[data-platform-gallery]');
        await exerciseGallery(g, 'gallery', true);
        const n = await g.locator('[data-gallery-slide]').count();
        await g.focus();
        await page.keyboard.press('ArrowRight');
        await slideState(g, 'gallery', 0, n);
    });

    test('J11 responsive Studio usability', async ({ page }) => {
        timeoutLong();
        for (const width of [768, 390, 320]) {
            await page.setViewportSize({ width, height: 844 });
            for (const path of [STUDIO, PROJECTS, projects[0]]) {
                await visit(page, path);
                await noOverflow(page);
                if (path === projects[0])
                    await contained(page.locator('[data-platform-gallery]'));
            }
        }
    });
});

// K — Legal and error recovery (6)
test.describe('K — Legal and error recovery @acceptance', () => {
    test('K01 legal direct links', async ({ page }) => {
        for (const id of legal) {
            await visit(page, '/legal.html#' + id);
            await expect(page.locator('#' + id)).toBeVisible();
        }
    });

    test('K02 legal navigation and unobscured targets', async ({ page }) => {
        await visit(page, '/legal.html');
        for (const id of legal) {
            await navigate(page, '/legal.html#' + id);
            await anchorClear(page, id);
        }
    });

    test('K03 pricing terms from planner and service notices', async ({ page }) => {
        await visit(page, ROOT + '#scope');
        await navigate(page, '/legal.html#terms', page.locator('#scope-builder'));
        await visit(page, '/services.html');
        await navigate(page, '/legal.html#terms', page.locator('.service-pricing-notice').first());
    });

    test('K04 attribution links and external-link safety', async ({ page }) => {
        await visit(page, '/legal.html#credits');
        const links = page.locator('#credits a[href^="https:"]');
        expect(await links.count()).toBeGreaterThanOrEqual(5);
        for (const a of await links.all()) {
            await expect(a).toHaveAttribute('target', '_blank');
            await expect(a).toHaveAttribute('rel', /\bnoopener\b/);
        }
        const hrefs = await links.evaluateAll(nodes => nodes.map(a => a.href));
        for (const required of ['github.com/devicons/devicon', 'devicon.dev', 'commons.wikimedia.org', 'creativecommons.org/licenses/by-sa/4.0/'])
            expect(hrefs.some(h => h.includes(required))).toBeTruthy();
    });

    test('K05 custom error page recovery destinations', async ({ page }) => {
        timeoutLong();
        for (const path of [ROOT, CONTACT, '/services.html', '/work.html', '/process.html', '/government.html', '/about.html']) {
            await visit(page, '/404.html');
            await navigate(page, path);
        }
    });

    test('K06 @production unknown URL returns custom 404', async ({ page }) => {
        test.skip(!production, 'Requires actual GitHub Pages deployment');
        const response = await page.goto('/acceptance-test-nonexistent-page-83e2a.html');
        expect(response?.status()).toBe(404);
        await expect(page.getByRole('heading', { name: /page could not be found/i })).toBeVisible();
        await navigate(page, ROOT);
    });
});

// L — Responsive layout (8)
test.describe('L — Responsive layout @acceptance', () => {
    test('L01 all pages at representative widths without horizontal overflow', async ({ page }) => {
        timeoutLong();
        for (const width of [1920, 1280, 768, 390, 320]) {
            await page.setViewportSize({ width, height: 844 });
            for (const path of pages) {
                await test.step(`${width}px ${path}`, async () => {
                    await visit(page, path);
                    await noOverflow(page);
                });
            }
        }
    });

    test('L02 illustration across desktop and breakpoint widths', async ({ page }) => {
        timeoutLong();
        for (const width of widths) {
            await page.setViewportSize({ width, height: 844 });
            await visit(page, ROOT);
            await illustration(page);
        }
    });

    test('L03 major homepage splits stack on mobile', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await visit(page, ROOT);
        for (const selector of ['.home-services-layout', '.home-work .home-split', '.home-approach .home-split', '.home-government .home-split', '.home-planning-builder .scope-layout']) {
            const grid = page.locator(selector);
            const children = grid.locator(':scope > *');
            const a = await children.nth(0).boundingBox(), b = await children.nth(1).boundingBox();
            expect(a.y + a.height, selector).toBeLessThanOrEqual(b.y + 2);
        }
    });

    test('L04 navigation transitions at 900/901px', async ({ page }) => {
        await visit(page, ROOT);
        for (const width of [901, 900, 901, 390]) {
            await page.setViewportSize({ width, height: 844 });
            if (width > 900) {
                await expect(page.locator('#navlinks')).toBeVisible();
                await expect(page.locator('#mobileMenu')).toBeHidden();
                for (const a of await page.locator('#navlinks a').all())
                    await contained(a);
            }
            else {
                await expect(page.locator('#mobileMenu')).toBeVisible();
                await expect(page.locator('#navlinks')).toBeHidden();
                await page.locator('#mobileMenu').click();
                for (const a of await page.locator('#navlinks a').all())
                    await contained(a);
                await page.locator('#mobileMenu').click();
            }
        }
    });

    test('L05 contact controls fit narrow screens', async ({ page }) => {
        for (const width of [768, 390, 320]) {
            await page.setViewportSize({ width, height: 844 });
            await visit(page, CONTACT);
            for (const a of await form(page).locator('input:not([hidden]):not([type="hidden"]), select, textarea, button').all())
                await contained(a);
            await fillInquiry(page);
            await expect(submit(page)).toBeEnabled();
        }
    });

    test('L06 planner operates on narrow screens', async ({ page }) => {
        for (const width of [768, 390, 320]) {
            await page.setViewportSize({ width, height: 844 });
            await visit(page, ROOT);
            await selectScope(page, 'both', 'large', ['roles']);
            await expect(page.locator('#scopeTotal')).toHaveText('$6,800');
            for (const a of await page.locator('.scope-choice,.scope-output,#useScope').all())
                await contained(a);
        }
    });

    test('L07 modal containment and scrollability', async ({ page }) => {
        for (const width of [768, 390, 320]) {
            await page.setViewportSize({ width, height: 568 });
            await visit(page, '/process.html');
            await openDialog(page, 'scope-goals');
            await contained(dialog(page));
            const b = await dialog(page).boundingBox();
            expect(b.y).toBeGreaterThanOrEqual(-2);
            expect(b.y + b.height).toBeLessThanOrEqual(570);
            const scroll = dialog(page).locator('.process-scope-dialog-content');
            await scroll.evaluate(e => e.scrollTop = e.scrollHeight);
            expect(await scroll.evaluate(e => e.scrollTop)).toBeGreaterThan(0);
            await closeDialog(page);
        }
    });

    test('L08 portfolio and studio media containment', async ({ page }) => {
        for (const width of [1280, 390, 320]) {
            await page.setViewportSize({ width, height: 844 });
            await visit(page, '/work.html');
            for (const id of portfolio) {
                const g = gallery(page, id);
                await contained(g);
                await contained(g.locator('[data-carousel-slide]:not([hidden])'));
            }
            await visit(page, projects[0]);
            await contained(page.locator('[data-platform-gallery]'));
            await contained(page.locator('[data-gallery-slide]:not([hidden])'));
        }
    });
});

// M — Resource integrity (5)
test.describe('M — Resources and browser history @acceptance', () => {
    test('M01 @smoke first-party resource responses and network errors', async ({ page }) => {
        timeoutLong();
        const failures = [];
        const onResponse = r => {
            if (new URL(r.url()).origin === new URL(page.url()).origin && r.status() >= 400)
                failures.push(`${r.status()} ${r.url()}`);
        };
        const onFailed = r => {
            if (new URL(r.url()).origin === new URL(page.url()).origin && !/ERR_ABORTED|NS_BINDING_ABORTED|cancelled/i.test(r.failure()?.errorText || ''))
                failures.push(`${r.failure()?.errorText} ${r.url()}`);
        };
        page.on('response', onResponse);
        page.on('requestfailed', onFailed);
        for (const path of pages) {
            await visit(page, path);
            await page.waitForLoadState('load');
            await imageFailures(page);
        }
        expect([...new Set(failures)]).toEqual([]);
    });

    test('M02 no unexpected runtime exceptions on load or interaction', async ({ page }) => {
        timeoutLong();
        const errors = [];
        page.on('pageerror', e => errors.push(`${page.url()}: ${e.message}`));
        page.on('console', m => {
            if (m.type() === 'error')
                errors.push(`${page.url()}: ${m.text()}`);
        });

        for (const path of pages)
            await visit(page, path);
        await visit(page, ROOT);
        await selectScope(page);
        await visit(page, '/process.html');
        await openDialog(page, 'scope-goals');
        await closeDialog(page);
        await visit(page, '/work.html');
        await gallery(page, 'ras-systems').locator('[data-carousel-next]').click();
        expect(errors).toEqual([]);
    });

    test('M03 actual images decode successfully', async ({ page }) => {
        timeoutLong();
        const errors = [];
        for (const path of pages) {
            const response = await visit(page, path);
            let expectedCounts;
            if (path === '/work.html') {
                const html = await response.text();
                expectedCounts = await page.evaluate(({ html, ids }) => {
                    const source = new DOMParser().parseFromString(html, 'text/html');
                    return Object.fromEntries(ids.map(id => [id,
                        source.getElementById(id)?.querySelectorAll('[data-work-carousel] [data-carousel-slide]').length || 0
                    ]));
                }, { html, ids: portfolio });
            }
            const failed = await imageFailures(page);
            errors.push(...failed.map(x => `${path}: ${x.url}`));
            if (expectedCounts) {
                for (const [id, count] of Object.entries(expectedCounts)) {
                    expect(count, `${id}: slides declared in HTML`).toBeGreaterThan(0);
                    expect.soft(await gallery(page, id).locator('[data-carousel-slide]').count(), id).toBe(count);
                }
            }
        }
        expect(errors).toEqual([]);
    });

    test('M04 stylesheet, script and asset paths at each directory depth', async ({ page, request }) => {
        timeoutLong();
        for (const path of pages) {
            await visit(page, path);
            const urls = await page.evaluate(() => [...document.querySelectorAll('link[rel="stylesheet"][href],script[src],link[rel="icon"][href]')].map(e => e.href || e.src).filter(u => new URL(u).origin === location.origin));
            expect(urls.length, path).toBeGreaterThan(0);
            for (const url of new Set(urls)) {
                const r = await request.get(url);
                expect.soft(r.ok(), `${path} → ${url}`).toBeTruthy();
                if (url.endsWith('.css'))
                    expect.soft(r.headers()['content-type'], url).toContain('text/css');
            }
            const count = await page.evaluate(() => document.styleSheets.length);
            expect(count, path).toBeGreaterThan(0);
        }
    });

    test('M05 history across pages and anchors', async ({ page }) => {
        await visit(page, ROOT);
        await navigate(page, ROOT + '#services');
        await navigate(page, '/services.html#custom-development');
        await navigate(page, '/services.html#pricing-software');
        await page.goBack();
        await destination(page, '/services.html#custom-development');
        await page.goBack();
        await destination(page, ROOT + '#services');
        await page.goForward();
        await destination(page, '/services.html#custom-development');
        await page.goForward();
        await destination(page, '/services.html#pricing-software');
    });
});

// N — Accessibility (5)
async function tabTo(page, locator, max = 100) {
    for (let i = 0; i < max; i++) {
        if (await locator.evaluate(e => e === document.activeElement))
            return;
        await page.keyboard.press('Tab');
    }
    await expect(locator).toBeFocused();
}

test.describe('N — Accessibility @acceptance', () => {
    test('N02 accessibility of interactive states', async ({ page }) => {
        timeoutLong();
        await page.setViewportSize({ width: 390, height: 844 });
        await visit(page, ROOT);
        await page.locator('#mobileMenu').click();
        await audit(page);
        await visit(page, '/process.html');
        await openDialog(page, 'scope-goals');
        await audit(page);
        await mockFormspree(page, (r, n) => n === 1 ? reject(r) : success(r));
        await visit(page, CONTACT);
        await fillInquiry(page);
        await submit(page).click();
        await expectFailure(page);
        await audit(page);
        await submit(page).click();
        await expectSuccess(page);
        await audit(page);
    });

    test('N03 keyboard-only inquiry journey', async ({ page }) => {
        await mockFormspree(page);
        await visit(page, ROOT);
        await tabTo(page, page.locator('.site-header-cta'));
        await page.keyboard.press('Enter');
        await destination(page, CONTACT);
        for (const [id, value] of [['contact-first-name', 'Keyboard'], ['contact-last-name', 'Test'], ['contact-email', 'keyboard@example.com']]) {
            await tabTo(page, page.locator('#' + id));
            await page.keyboard.type(value);
        }
        await tabTo(page, details(page));
        await page.keyboard.type('Keyboard-only inquiry.');
        await tabTo(page, submit(page));
        await page.keyboard.press('Enter');
        await expectSuccess(page);
    });

    test('N04 keyboard-only planner controls', async ({ page }) => {
        await visit(page, ROOT + '#scope');
        const kind = page.locator('[data-scope-group="kind"] [data-value="both"]');
        await tabTo(page, kind, 160);
        await page.keyboard.press('Space');
        const size = page.locator('[data-scope-group="size"] [data-value="large"]');
        await tabTo(page, size, 160);
        await page.keyboard.press('Space');
        const extra = page.locator('.scope-checks input[value="booking"]');
        await tabTo(page, extra, 160);
        await page.keyboard.press('Space');
        await expect(page.locator('#scopeTotal')).toHaveText('$6,800');
        await expect(page.locator('#scopeAddons')).toContainText(extras.booking);
        await tabTo(page, page.locator('#useScope'));
        await page.keyboard.press('Enter');
        await destination(page, CONTACT + '#project-inquiry');
    });

    test('N05 modal keyboard focus containment', async ({ page }) => {
        await visit(page, '/process.html');
        const t = await openDialog(page, 'scope-goals');
        for (const key of ['Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
            await page.keyboard.press(key);
            expect(await dialog(page).evaluate(d => d.contains(document.activeElement) || document.activeElement === d)).toBeTruthy();
        }
        await page.keyboard.press('Escape');
        await expect(t).toBeFocused();
    });

    test('N06 reduced motion scroll controls and marquee', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await visit(page, ROOT);
        await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
        await page.evaluate(() => scrollTo(0, 1000));
        await page.locator('#back-to-top').click();
        await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThanOrEqual(2);
        await marquee(page).scrollIntoViewIfNeeded();
        const before = await scrollPosition(page);
        await page.mouse.move(1, 1);
        await page.waitForTimeout(350);
        expect(await scrollPosition(page)).toBe(before);
    });
});

// O — SEO and production acceptance (9)
// Missing metadata is an acceptance finding, not an automatic skip.
test.describe('O — SEO and production @acceptance', () => {
    test('O01 sitemap URLs resolve to intended pages', async ({ request }) => {
        const urls = await getSitemap(request);
        expect(urls.length).toBeGreaterThan(0);
        for (const u of urls) {
            expect(u.origin).toBe(PROD);
            expect(publicPages.map(normalized)).toContain(normalized(u.pathname));
            const r = await request.get(u.pathname);
            expect.soft(r.ok(), u.href).toBeTruthy();
            expect.soft(r.headers()['content-type'], u.href).toContain('text/html');
        }
    });

    test('O02 sitemap covers all indexable public pages', async ({ page, request }) => {
        timeoutLong();
        const urls = (await getSitemap(request)).map(u => normalized(u.pathname));
        expect(new Set(urls).size).toBe(urls.length);
        for (const path of publicPages) {
            await visit(page, path);
            const robots = await page.locator('meta[name="robots"]').evaluateAll(nodes => nodes[0]?.content ?? null);
            if (!robots?.match(/\bnoindex\b/i))
                expect.soft(urls, `Missing indexable page ${path}`).toContain(normalized(path));
        }
    });

    test('O03 crawler policy permits public pages', async ({ request }) => {
        const r = await request.get('/robots.txt');
        expect(r.ok()).toBeTruthy();
        const source = (await r.text()).replace(/#.*$/gm, '');
        expect(source).toMatch(/User-agent:\s*\*/i);
        expect(source).toMatch(/Sitemap:\s*https:\/\/mcgregorsystemsusa\.com\/sitemap\.xml/i);
        const blocked = [...source.matchAll(/^\s*Disallow:\s*(\S+)/gmi)].map(m => m[1]);
        for (const path of publicPages)
            expect(blocked.filter(p => path.startsWith(p))).toEqual([]);
    });

    test('O04 canonical URL integrity', async ({ page, request }) => {
        timeoutLong();
        for (const path of publicPages) {
            await visit(page, path);
            const canonical = page.locator('link[rel="canonical"]');
            const n = await canonical.count();
            expect.soft(n, `${path} canonical count`).toBe(1);
            if (n !== 1)
                continue;
            const url = new URL(await canonical.getAttribute('href'), page.url());
            expect.soft(url.origin, path).toBe(PROD);
            expect.soft(normalized(url.pathname), path).toBe(normalized(path));
            expect.soft(url.hash, path).toBe('');
            const r = await request.get(url.pathname);
            expect.soft(r.ok(), url.href).toBeTruthy();
        }
    });

    test('O05 meaningful unique title and description', async ({ page }) => {
        timeoutLong();
        const titles = new Set(), descriptions = new Set();
        for (const path of publicPages) {
            await visit(page, path);
            const title = (await page.title()).trim();
            const meta = page.locator('meta[name="description"]');
            const description = await meta.count() ? (await meta.first().getAttribute('content') || '').trim() : '';
            expect.soft(title.length, path).toBeGreaterThan(10);
            expect.soft(description.length, path).toBeGreaterThan(30);
            expect.soft(titles.has(title), `Duplicate title: ${path}`).toBeFalsy();
            if (description)
                expect.soft(descriptions.has(description), `Duplicate description: ${path}`).toBeFalsy();
            titles.add(title);
            descriptions.add(description);
        }
    });

    test('O06 configured social sharing metadata and images', async ({ page, request }) => {
        timeoutLong();
        for (const path of publicPages) {
            await visit(page, path);
            const meta = await page.locator('meta[property^="og:"]').evaluateAll(nodes => Object.fromEntries(nodes.map(n => [n.getAttribute('property'), n.content])));
            expect.soft(Boolean(meta['og:title'] && meta['og:description'] && meta['og:url'] && meta['og:image']), `${path}: missing Open Graph fields`).toBeTruthy();
            if (meta['og:url']) {
                const u = new URL(meta['og:url'], page.url());
                expect.soft(u.origin, path).toBe(PROD);
                expect.soft(normalized(u.pathname), path).toBe(normalized(path));
            }
            if (meta['og:image']) {
                const u = new URL(meta['og:image'], page.url());
                const r = await request.get(u.origin === PROD ? u.pathname : u.href);
                expect.soft(r.ok(), u.href).toBeTruthy();
                expect.soft(r.headers()['content-type'], u.href).toMatch(/^image\//);
            }
        }
    });

    test('O07 structured data parses and references valid internal URLs', async ({ page, request }) => {
        timeoutLong();
        let total = 0;
        const errors = [];
        for (const path of publicPages) {
            await visit(page, path);
            const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
            for (const block of blocks) {
                total++;
                let value;
                try {
                    value = JSON.parse(block);
                }
                catch (e) {
                    errors.push(`${path}: ${e.message}`);
                    continue;
                }
                const urls = [];
                function walk(v) {
                    if (typeof v === 'string' && v.startsWith(PROD))
                        urls.push(v);
                    else if (v && typeof v === 'object')
                        Object.values(v).forEach(walk);
                }
                walk(value);
                for (const raw of new Set(urls)) {
                    const u = new URL(raw);
                    const r = await request.get(u.pathname + u.search);
                    if (!r.ok())
                        errors.push(`${path}: ${raw} (${r.status()})`);
                }
            }
        }
        expect.soft(total, 'No JSON-LD published anywhere').toBeGreaterThan(0);
        expect(errors).toEqual([]);
    });

    test('O08 @production secure deployed resources', async ({ page }) => {
        test.skip(!production, 'Requires HTTPS production deployment');
        timeoutLong();
        const errors = [];
        page.on('request', r => {
            if (r.url().startsWith('http://'))
                errors.push(`Insecure request: ${r.url()}`);
        });
        page.on('response', r => {
            if (r.url().startsWith(PROD) && r.status() >= 400)
                errors.push(`${r.status()} ${r.url()}`);
        });

        for (const path of pages) {
            await visit(page, path);
            expect(new URL(page.url()).protocol).toBe('https:');
            await page.waitForLoadState('load');
            await imageFailures(page);
        }
        expect(errors).toEqual([]);
    });

    test('O09 favicon branding at all directory depths', async ({ page, request }) => {
        timeoutLong();
        for (const path of pages) {
            await visit(page, path);
            const icon = page.locator('link[rel~="icon"]').first();
            const n = await icon.count();
            expect.soft(n, `${path}: missing favicon`).toBe(1);
            if (!n)
                continue;
            const href = await icon.evaluate(e => e.href);
            const r = await request.get(href);
            expect.soft(r.ok(), `${path}: ${href}`).toBeTruthy();
            expect.soft(r.headers()['content-type'], href).toMatch(/^image\//);
        }
    });
});

// P — Frequently asked questions (12)

const faqCategories = [
    ['about', 6],
    ['pricing', 7],
    ['website-development', 8],
    ['domains-hosting', 7],
    ['custom-software', 8],
    ['modernization', 5],
    ['development-process', 6],
    ['ownership-support', 7],
    ['government-contracting', 5]
];

const faqQuestions = p => p.locator('details.faq-question');

test.describe('P — Frequently asked questions @acceptance', () => {
    test('P01 @smoke nine categories and all 59 questions', async ({ page }) => {
        await visit(page, FAQ);
        await expect(page.locator('.faq-category')).toHaveCount(9);
        await expect(page.locator('.faq-topic-grid a')).toHaveCount(9);
        await expect(faqQuestions(page)).toHaveCount(59);

        const content = await page.locator('.faq-category').evaluateAll(nodes => nodes.map(category => ({
            id: category.id,
            heading: category.querySelector('h2')?.textContent.trim(),
            questions: Array.from(category.querySelectorAll('details.faq-question'), q => ({
                id: q.id,
                question: q.querySelector(':scope > summary')?.textContent.trim(),
                answer: q.querySelector(':scope > .faq-answer')?.textContent.trim(),
                open: q.open
            }))
        })));

        expect(content.map(c => [c.id, c.questions.length])).toEqual(faqCategories);
        expect(content.every(c => c.heading)).toBeTruthy();

        const questions = content.flatMap(c => c.questions);

        expect(questions.every(q => q.id && q.question && q.answer && !q.open)).toBeTruthy();
        expect(new Set(questions.map(q => q.id)).size).toBe(59);
        expect(new Set(questions.map(q => q.question)).size).toBe(59);
    });

    test('P02 each question expands and collapses independently', async ({ page }) => {
        timeoutLong();
        await visit(page, FAQ);

        const questions = faqQuestions(page);

        for (const question of await questions.all()) {
            const answer = question.locator('.faq-answer');

            await expect(answer).toBeHidden();
            await question.locator('summary').click();
            await expect(question).toHaveJSProperty('open', true);
            await expect(answer).toBeVisible();
        }

        await expect(page.locator('details.faq-question[open]')).toHaveCount(59);

        for (const question of await questions.all()) {
            await question.locator('summary').click();
            await expect(question).toHaveJSProperty('open', false);
            await expect(question.locator('.faq-answer')).toBeHidden();
        }

        await expect(page.locator('details.faq-question[open]')).toHaveCount(0);
    });

    test('P03 native keyboard disclosure controls', async ({ page }) => {
        await visit(page, FAQ);

        const question = faqQuestions(page).first();
        const summary = question.locator('summary');

        await summary.focus();
        await expect(summary).toBeFocused();

        await page.keyboard.press('Enter');
        await expect(question).toHaveJSProperty('open', true);
        await expect(question.locator('.faq-answer')).toBeVisible();
        await expect(summary).toBeFocused();

        await page.keyboard.press('Space');
        await expect(question).toHaveJSProperty('open', false);
        await expect(question.locator('.faq-answer')).toBeHidden();
        await expect(summary).toBeFocused();
    });

    test('P04 category navigation and return link', async ({ page }) => {
        timeoutLong();
        await visit(page, FAQ);

        await follow(
            page,
            page.locator('.faq-intro-actions a[href="#faq-topics"]'),
            FAQ + '#faq-topics'
        );

        await settledAnchor(page, 'faq-topics');

        for (const [id] of faqCategories) {
            await follow(
                page,
                page.locator(`.faq-topic-grid a[href="#${id}"]`),
                FAQ + '#' + id
            );

            await settledAnchor(page, id);
        }

        await follow(
            page,
            page.locator('.faq-return a'),
            FAQ + '#faq-topics'
        );

        await settledAnchor(page, 'faq-topics');
    });

    test('P05 individual question deep links', async ({ page }) => {
        timeoutLong();
        await visit(page, FAQ);

        const ids = await faqQuestions(page).evaluateAll(
            nodes => nodes.map(n => n.id)
        );

        // Test representative questions at the beginning,
        // middle, and end of the document.
        for (const id of [ids[0], ids[29], ids[58]]) {
            await page.goto('about:blank');

            const response = await visit(page, FAQ + '#' + id);

            expect(response).not.toBeNull();

            await settledAnchor(page, id);

            const question = page.locator('#' + id);

            await question.locator('summary').click();
            await expect(question.locator('.faq-answer')).toBeVisible();
        }

        // Verify same-document fragment navigation.
        await visit(page, FAQ);
        await visit(page, FAQ + '#' + ids[29]);
        await settledAnchor(page, ids[29]);
    });

    test.describe('Static content without JavaScript', () => {
        test.use({ javaScriptEnabled: false });

        test('P06 all answers remain available without JavaScript', async ({ page }) => {
            const response = await page.goto(FAQ);

            expect(response?.ok()).toBeTruthy();

            await expect(faqQuestions(page)).toHaveCount(59);
            await expect(page.locator('.faq-category')).toHaveCount(9);

            const answers = await page.locator('.faq-answer').allTextContents();

            expect(answers).toHaveLength(59);
            expect(answers.every(answer => answer.trim().length > 0)).toBeTruthy();

            const question = faqQuestions(page).first();

            await expect(question.locator('.faq-answer')).toBeHidden();

            await question.locator('summary').click();

            await expect(question.locator('.faq-answer')).toBeVisible();
            await expect(question.locator('.faq-answer a')).toBeVisible();

            await question.locator('summary').click();

            await expect(question.locator('.faq-answer')).toBeHidden();

            await page.locator('.faq-topic-grid a[href="#pricing"]').click();

            await expect(page).toHaveURL(/faq\.html#pricing$/);
        });
    });

    test('P07 contextual links from existing business pages', async ({ page }) => {
        timeoutLong();

        const routes = [
            [ROOT, '#scope', FAQ],
            ['/services.html', '#pricing-software', FAQ + '#custom-software'],
            ['/services.html', '#pricing-websites', FAQ + '#website-development'],
            ['/services.html', '#pricing-websites', FAQ + '#domains-hosting'],
            ['/services.html', '#pricing-integrations', FAQ + '#custom-software'],
            ['/services.html', '#pricing-existing', FAQ + '#modernization'],
            ['/services.html', '#pricing-contracts', FAQ + '#government-contracting'],
            ['/services.html', '#pricing-ongoing', FAQ + '#ownership-support'],
            ['/services.html', '#pricing-notes', FAQ + '#pricing'],
            ['/process.html', '.process-scope-copy', FAQ + '#development-process'],
            ['/process.html', '#deliverables', FAQ + '#ownership-support'],
            [CONTACT, '.contact-page-details', FAQ],
            [CONTACT, '.contact-page-next', FAQ + '#pricing'],
            ['/government.html', '.government-engagement-copy', FAQ + '#government-contracting']
        ];

        for (const [source, selector, target] of routes) {
            await visit(page, source);
            await navigate(page, target, page.locator(selector));
        }
    });

    test('P08 FAQ answer links and inquiry paths', async ({ page }) => {
        timeoutLong();

        for (const [id, target] of [
            ['website-development-cost', '/services.html#pricing-websites'],
            ['software-testing', '/process.html#stages'],
            ['sdvob-certification', '/government.html'],
            ['confidentiality-and-data-security', '/legal.html#privacy']
        ]) {
            await visit(page, FAQ);

            const question = page.locator('#' + id);

            await question.locator('summary').click();

            await navigate(
                page,
                target,
                question.locator('.faq-answer')
            );
        }

        await visit(page, FAQ);

        await navigate(
            page,
            '/legal.html#terms',
            page.locator('.faq-disclaimer')
        );

        for (const selector of ['.faq-intro-actions', '.faq-cta']) {
            await visit(page, FAQ);

            await navigate(
                page,
                CONTACT,
                page.locator(selector)
            );

            await expect(form(page)).toBeVisible();
        }
    });

    test('P09 responsive layout with collapsed and expanded questions', async ({ page }) => {
        timeoutLong();

        for (const width of [1280, 1100, 980, 901, 900, 720, 480, 390, 320]) {
            await page.setViewportSize({ width, height: 844 });

            await visit(page, FAQ);
            await noOverflow(page);

            if (width > 900) {
                await contained(page.locator('.site-header-cta'));

                for (const link of await page.locator('#navlinks a').all())
                    await contained(link);
            }

            // Open all questions to verify the maximum-content layout.
            await faqQuestions(page).evaluateAll(
                nodes => nodes.forEach(q => q.open = true)
            );

            await noOverflow(page);

            for (const selector of [
                '.faq-topic-grid',
                '.faq-question-list',
                '.faq-answer'
            ]) {
                for (const item of await page.locator(selector).all())
                    await contained(item);
            }
        }
    });

    test('P10 accessibility of collapsed and expanded FAQ states', async ({ page }) => {
        timeoutLong();

        for (const width of [1280, 390]) {
            await page.setViewportSize({ width, height: 844 });

            await visit(page, FAQ);

            // Verify the initial collapsed state.
            await audit(page);

            // Verify multiple simultaneously expanded questions.
            for (const question of [
                faqQuestions(page).first(),
                faqQuestions(page).last()
            ]) {
                await question.locator('summary').click();
            }

            await audit(page);
        }
    });

    test('P11 sitemap and llms.txt FAQ references', async ({ request }) => {
        const urls = await getSitemap(request);

        expect(urls.filter(u => u.href === PROD + FAQ)).toHaveLength(1);
        expect(urls).toHaveLength(publicPages.length);

        const response = await request.get('/llms.txt');

        expect(response.ok()).toBeTruthy();

        const source = await response.text();

        expect(source).toContain(`](${PROD}${FAQ})`);

        for (const [id] of faqCategories)
            expect(source).toContain(`](${PROD}${FAQ}#${id})`);
    });

    test('P12 FAQ metadata and structured data in original HTML', async ({ page, request }) => {
        const response = await request.get(FAQ);

        expect(response.ok()).toBeTruthy();

        const html = await response.text();

        // Parse the original HTTP response rather than the rendered page.
        // This verifies that FAQ content and metadata do not depend on
        // JavaScript execution.
        const data = await page.evaluate(html => {
            const doc = new DOMParser().parseFromString(html, 'text/html');

            const meta = (attribute, key) =>
                doc.querySelector(`meta[${attribute}="${key}"]`)?.content;

            return {
                title: doc.title,
                description: meta('name', 'description'),
                canonical: doc.querySelector('link[rel="canonical"]')?.getAttribute('href'),
                ogTitle: meta('property', 'og:title'),
                ogDescription: meta('property', 'og:description'),
                ogURL: meta('property', 'og:url'),
                twitterTitle: meta('name', 'twitter:title'),
                twitterDescription: meta('name', 'twitter:description'),
                twitterImage: meta('name', 'twitter:image'),
                schema: Array.from(
                    doc.querySelectorAll('script[type="application/ld+json"]'),
                    s => JSON.parse(s.textContent)
                ),
                questionCount: doc.querySelectorAll('details.faq-question').length,
                answerCount: doc.querySelectorAll('details.faq-question > .faq-answer').length
            };
        }, html);

        expect(data.title).toMatch(/Software & Website Development FAQ/i);
        expect(data.description.length).toBeGreaterThan(30);

        expect(data.canonical).toBe(PROD + FAQ);

        expect(data.ogURL).toBe(data.canonical);
        expect(data.ogTitle).toBe(data.title);
        expect(data.ogDescription).toBe(data.description);

        expect(data.twitterTitle).toBe(data.title);
        expect(data.twitterDescription).toBe(data.description);
        expect(data.twitterImage).toBeTruthy();

        expect(data.schema).toContainEqual(expect.objectContaining({
            '@type': 'WebPage',
            url: PROD + FAQ,
            name: data.title,
            description: data.description
        }));

        expect(data.questionCount).toBe(59);
        expect(data.answerCount).toBe(59);
    });
});