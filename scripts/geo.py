"""Search and AI-search setup for the Sonai Logix site (SEO + GEO).

Run from the repo root:   python3 scripts/geo.py
Switch domain:            python3 scripts/geo.py --domain https://sonailogix.com

What it does (safe to re-run):
  1. With --domain: swaps the old base URL for the new one in every page, api/*.js, robots.txt,
     sitemap.xml and site.json (canonicals, og:url, og:image, JSON-LD all follow).
  2. Adds one linked JSON-LD graph to every page (<script id="sl-graph">): the company
     (ProfessionalService), its founder, the website, the page itself and a breadcrumb.
     The home page also gets the full service catalog and the FAQ that is visible on it.
  3. Points the older per-page JSON-LD blocks at that same company and founder by @id,
     so search engines and AI assistants see one clear entity instead of several.
  4. Rewrites sitemap.xml (with last-changed dates from git), robots.txt (welcomes
     search and AI crawlers) and llms.txt (a plain-language map of the site for AI tools).

The facts about the business live in site.json. Edit them there, then re-run.
"""
import html, json, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
CFG_PATH = ROOT / "site.json"
CFG = json.loads(CFG_PATH.read_text(encoding="utf-8"))

# ---------- 1. domain swap ----------
if "--domain" in sys.argv:
    new = sys.argv[sys.argv.index("--domain") + 1].rstrip("/")
    old = CFG["url"].rstrip("/")
    if new != old:
        for p in list(ROOT.glob("*.html")) + list(ROOT.glob("api/*.js")) + [ROOT / "robots.txt", ROOT / "sitemap.xml", ROOT / "llms.txt"]:
            if p.exists():
                p.write_text(p.read_text(encoding="utf-8").replace(old, new), encoding="utf-8", newline="\n")
        CFG["url"] = new
        CFG_PATH.write_text(json.dumps(CFG, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
        print(f"Domain: {old} -> {new}")

BASE = CFG["url"].rstrip("/")
ORG, FOUNDER, SITE = BASE + "/#org", BASE + "/#founder", BASE + "/#website"
SKIP = {"404.html"}


def page_url(name):
    return BASE + "/" if name == "index.html" else f"{BASE}/{name}"


def meta(s, pat):
    m = re.search(pat, s, re.S)
    return html.unescape(m.group(1)).strip() if m else ""


def title_of(s):
    return meta(s, r"<title>(.*?)</title>")


def desc_of(s):
    return meta(s, r'<meta name="description" content="([^"]*)"')


def short_title(s):
    t = re.sub(r"\s*\|\s*(Sonai Logix|Build\. Source\.).*$", "", title_of(s)).strip()
    return "Sonai Logix home page" if t == "Sonai Logix" else t


def git_date(p):
    try:
        out = subprocess.run(["git", "log", "-1", "--format=%cs", "--", p.name], cwd=ROOT,
                             capture_output=True, text=True).stdout.strip()
        return out or None
    except Exception:
        return None


# ---------- 2. shared graph ----------
def org_node(full):
    node = {"@type": "Organization", "@id": ORG, "name": CFG["name"],
            "url": BASE + "/", "logo": {"@type": "ImageObject", "url": BASE + CFG["logo"]}}
    if not full:
        return node
    node.update({
        "alternateName": CFG.get("alternateNames", []),
        "legalName": CFG.get("legalName") or None,
        "slogan": CFG["slogan"], "description": CFG["description"],
        "email": CFG["email"], "image": BASE + CFG["image"],
        "founder": {"@id": FOUNDER},
        "areaServed": {"@type": "Country", "name": "United States"},
        "knowsAbout": CFG["knowsAbout"],
        "contactPoint": {"@type": "ContactPoint", "contactType": "sales", "email": CFG["email"],
                         "url": BASE + "/book.html", "availableLanguage": ["English"]},
        "hasOfferCatalog": {"@type": "OfferCatalog", "name": "Sonai Logix services",
                            "itemListElement": [{"@type": "Offer", "itemOffered": {
                                "@type": "Service", "@id": f"{BASE}/services.html#{s['id']}",
                                "name": s["name"], "serviceType": s["serviceType"],
                                "description": s["description"], "url": f"{BASE}/services.html#{s['id']}",
                                "provider": {"@id": ORG}, "areaServed": "US"}} for s in CFG["services"]]},
        "sameAs": CFG.get("sameAs", []),
    })
    return {k: v for k, v in node.items() if v not in (None, [], "")}


def founder_node(full):
    node = {"@type": "Person", "@id": FOUNDER, "name": CFG["founder"]["name"], "url": BASE + "/about.html"}
    if full:
        node.update({"jobTitle": CFG["founder"]["jobTitle"], "description": CFG["founder"]["description"],
                     "worksFor": {"@id": ORG}, "knowsAbout": CFG["founder"]["knowsAbout"]})
    return node


def faq_from(s):
    items = []
    for m in re.finditer(r"<details[^>]*>\s*<summary[^>]*>(.*?)</summary>(.*?)</details>", s, re.S):
        q = html.unescape(re.sub(r"<[^>]+>", "", m.group(1))).strip()
        a = html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", m.group(2)))).strip()
        if q and a:
            items.append({"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}})
    return items


def graph_for(name, s):
    url = page_url(name)
    is_home, is_about = name == "index.html", name == "about.html"
    page_type = {"index.html": "WebPage", "about.html": "AboutPage", "tools.html": "CollectionPage",
                 "book.html": "ContactPage"}.get(name, "WebPage")
    g = [org_node(is_home), founder_node(is_home or is_about),
         {"@type": "WebSite", "@id": SITE, "url": BASE + "/", "name": CFG["name"],
          "description": CFG["description"], "publisher": {"@id": ORG}, "inLanguage": "en-US"}]
    page = {"@type": page_type, "@id": url + "#webpage", "url": url, "name": title_of(s),
            "description": desc_of(s), "isPartOf": {"@id": SITE}, "publisher": {"@id": ORG},
            "inLanguage": "en-US"}
    d = git_date(ROOT / name)
    if d:
        page["dateModified"] = d
    if is_home:
        page["about"] = {"@id": ORG}
    elif is_about:
        page["about"] = {"@id": ORG}
        page["mainEntity"] = {"@id": ORG}
    if not is_home:
        crumbs = [("Home", BASE + "/")]
        parent = CFG["parents"].get(name)
        if parent:
            crumbs.append((parent[1], f"{BASE}/{parent[0]}"))
        crumbs.append((short_title(s), url))
        page["breadcrumb"] = {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(crumbs)]}
    g.append(page)
    faq = faq_from(s)
    if faq:
        g.append({"@type": "FAQPage", "@id": url + "#faq", "url": url, "isPartOf": {"@id": url + "#webpage"},
                  "mainEntity": faq})
    return {"@context": "https://schema.org", "@graph": g}


def relink(obj):
    """Point older blocks' Sonai Logix / Sony Simon nodes at the shared @ids."""
    if isinstance(obj, list):
        return [relink(x) for x in obj]
    if not isinstance(obj, dict):
        return obj
    t, n = obj.get("@type"), obj.get("name")
    if t == "Organization" and n == CFG["name"]:
        return {"@id": ORG}
    if t == "Person" and n == CFG["founder"]["name"]:
        return {"@id": FOUNDER}
    out = {k: relink(v) for k, v in obj.items()}
    kind = out.get("@type")
    if kind == "Service":
        out["provider"] = {"@id": ORG}
    elif kind == "WebApplication":
        out.setdefault("publisher", {"@id": ORG})
    elif kind == "Article":
        out.setdefault("author", {"@id": FOUNDER})
        out.setdefault("publisher", {"@id": ORG})
    return out


LD = re.compile(r'<script type="application/ld\+json"( id="sl-graph")?>(.*?)</script>\n?', re.S)

pages = sorted(p for p in ROOT.glob("*.html"))
for p in pages:
    s = p.read_text(encoding="utf-8")
    if p.name in SKIP:
        continue

    def repl(m):
        if m.group(1):  # our own block from a previous run: drop, re-added below
            return ""
        data = json.loads(m.group(2))
        if (p.name, data.get("@type")) in (("index.html", "Organization"), ("about.html", "AboutPage")):
            return ""  # replaced by the company and page nodes in the graph
        return '<script type="application/ld+json">' + json.dumps(relink(data), ensure_ascii=False,
                                                                   separators=(",", ":")) + "</script>\n"
    s = LD.sub(repl, s)
    block = ('<script type="application/ld+json" id="sl-graph">'
             + json.dumps(graph_for(p.name, s), ensure_ascii=False, separators=(",", ":")) + "</script>\n")
    s = s.replace("</head>", block + "</head>", 1)
    p.write_text(s, encoding="utf-8", newline="\n")

# ---------- 3. sitemap ----------
prio = {"index.html": "1.0", "services.html": "0.9", "about.html": "0.8", "work.html": "0.8",
        "book.html": "0.8", "tools.html": "0.8", "privacy.html": "0.2"}
rows = []
for p in pages:
    if p.name in SKIP:
        continue
    d = git_date(p)
    rows.append(f"<url><loc>{page_url(p.name)}</loc>" + (f"<lastmod>{d}</lastmod>" if d else "")
                + f"<priority>{prio.get(p.name, '0.6')}</priority></url>")
rows.sort(key=lambda r: (r.find("<loc>" + BASE + "/<") < 0, r))
(ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n'
                                  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                  + "\n".join(rows) + "\n</urlset>\n", encoding="utf-8", newline="\n")

# ---------- 4. robots.txt ----------
bots = ["Googlebot", "Bingbot", "OAI-SearchBot", "ChatGPT-User", "GPTBot", "PerplexityBot",
        "Perplexity-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "Google-Extended",
        "Applebot", "Applebot-Extended", "DuckAssistBot", "Amazonbot", "meta-externalagent"]
robots = ["# Sonai Logix welcomes search engines and AI assistants.",
          "# A plain-language summary for AI tools is at /llms.txt", ""]
for b in bots:
    robots += [f"User-agent: {b}", "Allow: /", "Disallow: /api/", ""]
robots += ["User-agent: *", "Allow: /", "Disallow: /api/", "", f"Sitemap: {BASE}/sitemap.xml", ""]
(ROOT / "robots.txt").write_text("\n".join(robots), encoding="utf-8", newline="\n")

# ---------- 5. llms.txt ----------
info = {p.name: (short_title(p.read_text(encoding="utf-8")), desc_of(p.read_text(encoding="utf-8"))) for p in pages if p.name not in SKIP}
L = [f"# {CFG['name']}", "", f"> {CFG['llmsSummary']}", ""]
L += CFG["llmsFacts"] + [""]
listed = {n for ns in CFG["llmsSections"].values() for n in ns} | {"privacy.html"}
rest = [n for n in info if n not in listed]  # any page not placed in a section goes under the last one
sections = list(CFG["llmsSections"].items())
for i, (section, names) in enumerate(sections):
    L += [f"## {section}", ""]
    for n in names + (rest if i == len(sections) - 1 else []):
        if n in info:
            L.append(f"- [{info[n][0]}]({page_url(n)}): {info[n][1]}")
    L.append("")
L += ["## Optional", "", f"- [Privacy notice]({page_url('privacy.html')}): {info['privacy.html'][1]}", ""]
(ROOT / "llms.txt").write_text("\n".join(L), encoding="utf-8", newline="\n")

print(f"Updated {len(pages) - len(SKIP)} pages, sitemap.xml, robots.txt and llms.txt for {BASE}")
