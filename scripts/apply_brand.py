"""Apply the shared Sonai Logix header, footer, fonts and stylesheet to every page.

Run from the repo root:  python3 scripts/apply_brand.py
Safe to re-run: the header and footer live between <!--sl:header--> / <!--sl:footer--> markers,
so changing them here and re-running updates all pages at once.
"""
import pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent

NAV = [("/services.html", "Services"), ("/services.html#industries", "Industries"), ("/work.html", "Work"),
       ("/tools.html", "Free tools"), ("/about.html", "About")]

HEADER = """<!--sl:header--><header class="sl-hdr" id="sl-hdr"><div class="sl-in">
<a class="sl-logo" href="/" aria-label="Sonai Logix, home"><img src="/logo/sonai-logix-horizontal-color.svg" alt="Sonai Logix" width="170" height="34"></a>
<nav class="sl-nav" aria-label="Main">""" + "".join(f'<a href="{h}">{t}</a>' for h, t in NAV) + """<a class="sl-btn sl-cta in-menu" href="/book.html">Book a free call</a></nav>
<a class="sl-btn sl-cta top" href="/book.html">Book a free call <span class="ar">&rarr;</span></a>
<button class="sl-menu" type="button" aria-label="Menu" aria-expanded="false"><span></span><span></span><span></span></button>
</div></header><!--/sl:header-->"""

FOOTER = """<!--sl:footer--><footer class="sl-ftr"><div class="sl-fin"><div class="sl-fgrid">
<div><img src="/logo/sonai-logix-horizontal-reverse.svg" alt="Sonai Logix" width="170" height="34"><p class="sl-tag">Build. Source. Automate. Scale.</p>
<p>Software, logistics tools, sourcing and automation for small and growing businesses.</p>
<p style="margin-top:14px"><a href="mailto:sonysimon.business@gmail.com">sonysimon.business@gmail.com</a></p></div>
<div><h2 class="sl-fh">Services</h2><ul><li><a href="/services.html#technology">Technology</a></li><li><a href="/services.html#logistics">Logistics</a></li><li><a href="/services.html#sourcing">Sourcing</a></li><li><a href="/services.html#commerce">Commerce</a></li><li><a href="/services.html#automation">Automation</a></li></ul></div>
<div><h2 class="sl-fh">Company</h2><ul><li><a href="/about.html">About</a></li><li><a href="/work.html">Work</a></li><li><a href="/dispatch-portal-case-study.html">Case study</a></li><li><a href="/book.html">Book a free call</a></li><li><a href="/ask.html">Ask the assistant</a></li></ul></div>
<div><h2 class="sl-fh">Free tools</h2><ul><li><a href="/tools.html">All tools</a></li><li><a href="/audit.html">Website check</a></li><li><a href="/load-profit-calculator.html">Load profit</a></li><li><a href="/automation-roi-calculator.html">Automation ROI</a></li><li><a href="/what-to-automate-first.html">What to automate first</a></li></ul></div>
</div><div class="sl-fbot"><span>&copy; 2026 Sonai Logix. All rights reserved.</span><span><a href="/privacy.html">Privacy</a> &middot; <a href="/sitemap.xml">Sitemap</a></span></div></div></footer><!--/sl:footer-->"""

HEAD_TAGS = ('<link rel="preload" href="/fonts/inter-display-700.woff2" as="font" type="font/woff2" crossorigin>'
             '<link rel="stylesheet" href="/ui/sonai.css">')
SCRIPT = '<script src="/ui/sonai.js" defer></script>'

def apply(html, name):
    # fonts + colours
    html = html.replace('"Barlow Condensed"', '"Inter Display"')
    html = re.sub(r'\bBarlow\b', 'Inter', html)
    html = re.sub(r'<link rel="preload" href="/?fonts/(?!inter)[^"]+" as="font"[^>]*>', '', html)
    html = re.sub(r'<meta name="theme-color" content="[^"]*">', '<meta name="theme-color" content="#0B1F44">', html)
    # brand name
    html = re.sub(r'(?<![/\w-])sonai(?![\w-])', 'Sonai Logix', html)
    html = html.replace('Sonai Logix Logix', 'Sonai Logix')
    # header
    if '<!--sl:header-->' in html:
        html = re.sub(r'<!--sl:header-->.*?<!--/sl:header-->', HEADER, html, flags=re.S)
    else:
        html, n = re.subn(r'<header class="tp-top">.*?</header>', HEADER, html, count=1, flags=re.S)
        if not n:
            html = re.sub(r'(<body[^>]*>)', r'\1' + HEADER, html, count=1)
    # footer
    if '<!--sl:footer-->' in html:
        html = re.sub(r'<!--sl:footer-->.*?<!--/sl:footer-->', FOOTER, html, flags=re.S)
    else:
        html, n = re.subn(r'<footer class="ftr">.*?</footer>', FOOTER, html, count=1, flags=re.S)
        if not n:
            html = html.replace('</body>', FOOTER + '\n</body>', 1)
    # stylesheet last in <head>, script before </body>
    html = re.sub(r'\n*' + re.escape(HEAD_TAGS) + r'\n*', '\n', html)
    html = html.replace('</head>', HEAD_TAGS + '\n</head>', 1)
    if SCRIPT not in html:
        html = html.replace('</body>', SCRIPT + '\n</body>', 1)
    return html

if __name__ == "__main__":
    for p in sorted(ROOT.glob("*.html")):
        new = apply(p.read_text(encoding="utf-8"), p.name)
        p.write_text(new, encoding="utf-8")
        print("updated", p.name)
