# A technique's lesson, as a view: one layout for both tiers.
#
# In reading order: what it is, in a sentence; a real board; why it works, told
# on that board; how to find it, each step saying what it turns up on the same
# board; the way it goes wrong; tips for spotting it; then whatever the tier adds
# at the end (how to do it in News+, or whether it's worth the trouble).
#
# The words are in lesson_data.py and master_data.py, in a small shorthand that
# md() turns into HTML: `code`, *bold*, _italic_, straight quotes. In the steps a
# square's name is bold without being asked, because the eye is going to and fro
# between the name and the board.

import re
import shell


def md(s, squares=False):
    """The shorthand, outside tags only."""
    out = []
    for k, part in enumerate(re.split(r"(<[^>]*>|`[^`]*`)", s)):
        if k % 2:
            out.append("<code>%s</code>" % part[1:-1] if part[0] == "`" else part)
            continue
        part = re.sub(r"\*([^*]+)\*", r"<b>\1</b>", part)
        part = re.sub(r"(?<![\w&])_([^_]+)_(?!\w)", r"<i>\1</i>", part)
        if squares: part = re.sub(r"\br[1-9]c[1-9]\b", r"<b>\g<0></b>", part)
        part = re.sub(r'(^|[\s(])"', r"\1&ldquo;", part).replace('"', "&rdquo;")
        out.append(part.replace("'", "&rsquo;").replace(" - ", " &ndash; "))
    return "".join(out)


def cap(s):
    """Capital first, unless it starts with a square's name or a list of them."""
    return s if re.match(r"r\d|`|\d", s) else s[0].upper() + s[1:]


def tip(t):
    lead, text = t[0], t[1]
    pic = t[2] if len(t) > 2 else None
    body = "<b>%s</b> %s" % (md(lead), md(text))
    if not pic: return "<li>%s</li>" % body
    fig, cap = pic
    return '<li class="pic"><div class="tfig">%s<p class="figcap">%s</p></div><p>%s</p></li>' % (fig, md(cap), body)


def render(t, foot, last=""):
    """t: id, n, family, title, short, often, look, figure, steps, scan, watch, tips."""
    steps = "".join("<li>%s</li>" % md(s, True) for s in t["steps"])
    scan = "".join("<li>%s%s</li>" % (md(s[0]), '<span class="here"><b>Here</b> %s</span>' % md(cap(s[1])) if len(s) > 1 and s[1] else "")
                   for s in (x if isinstance(x, tuple) else (x,) for x in t["scan"]))
    num = "<i>%s</i> " % t["n"] if t.get("n") else ""
    often = '<span class="often">%s</span>' % md(t["often"]) if t.get("often") else ""
    return f'''
<section class="view case" id="{t['id']}" data-title="{shell.plain(t.get('short', t['title']))}">
  <header class="viewhead">
    <span class="eyebrow">{num}{t['family']}{often}</span>
    <h2>{t['title']}</h2>
    <p class="look">{md(t['look'])}</p>
  </header>
  <div class="pair">
    {t['figure']}
    <div class="say">
      <h3 class="sub">Why it works</h3>
      <ol class="steps">{steps}</ol>
      <div class="scan"><span>How to find it</span><ol>{scan}</ol></div>
    </div>
    <p class="watch"><span>Where it goes wrong</span>{md(t['watch'])}</p>
  </div>
  <div class="tips"><h3 class="sub">Tips for spotting it</h3>
  <ul{' class="duo"' if sum(len(x) > 2 for x in t['tips']) > 1 else ''}>{"".join(tip(x) for x in t['tips'])}</ul></div>{last}
  {foot}
</section>'''


def aside(label, text):
    """The dashed box at the end."""
    text = md(text)
    return '\n  <div class="auto%s"><span>%s</span><p>%s</p></div>' % (shell.long(text), label, text)
