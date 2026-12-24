# The signs and the icons: every small drawing on the site that isn't a board.
#
# A SIGN is one pattern, drawn as what you look for: two dice with the same two
# pips, a skyscraper, a rectangle with a corner missing. It stands beside the
# pattern's name everywhere the name is, so the two are learned together. Each is
# on a 60-unit field and in a few colours, given by class and not by value, so one
# drawing works on white, on the dark and on a mat: .fs and .ls are the spots (the
# amber, which means the pattern here as everywhere), .fk and .lk what holds them
# together, .fh and .lh what goes, .fb the ground showing through. A fifth, .fi, is what is
# written on the amber, which is dark day and night. site.css says what each is where.
#
# An ICON is something you do. 24 units, 2.2 strokes, round ends, one solid part
# each. They are masks in assets/css/marks.css, so an icon is
#
#     <i class="ic ic-undo"></i>
#
# in any page or script, in whatever colour the words beside it are.
#
# Corners are turned, about a third of the shape's own height, and lines have
# round ends. A new one has to hold up at 20 pixels.
#
# Run:  python3 signs.py     (writes ../assets/js/signs.js and ../assets/css/marks.css)

import json
from urllib.parse import quote

SIGNS = {
    # The two singles have no lesson, but the coach names them all the time.
    "naked_single": (
        '<rect class="fs" x="13" y="13" width="34" height="34" rx="10.5"/><circle class="fi" cx="30" cy="30" r="5"/>'),
    "hidden_single": (
        '<rect class="lk" x="8.8" y="8.8" width="42.4" height="42.4" rx="11.5" stroke-width="4"/>'
        '<circle class="fh" cx="30" cy="19.5" r="2.4"/><circle class="fh" cx="40.5" cy="19.5" r="2.4"/>'
        '<circle class="fh" cx="19.5" cy="30" r="2.4"/><circle class="fh" cx="40.5" cy="30" r="2.4"/>'
        '<circle class="fh" cx="19.5" cy="40.5" r="2.4"/><circle class="fh" cx="30" cy="40.5" r="2.4"/><circle class="fh" cx="40.5" cy="40.5" r="2.4"/>'
        '<circle class="fs" cx="22.2" cy="22.2" r="6.6"/>'),
    "pointing": (
        '<rect class="lk" x="2.8" y="9.8" width="38.4" height="40.4" rx="8.2" stroke-width="3.6"/>'
        '<rect class="fs" x="7" y="22.5" width="14.5" height="15" rx="4.9"/>'
        '<rect class="fs" x="22.5" y="22.5" width="14.5" height="15" rx="4.9"/>'
        '<path class="lh" d="M47.1 26.1L50.1 23.1M47 32.8L56.4 23.4M49.6 36.6L59 27.3M55.9 36.9L58.9 33.9" stroke-width="2.8"/>'),
    "claiming": (
        '<path class="lh" d="M24.1 13.4L27.4 10.1M24 20.5L34.5 10M24 27.5L41.5 10M26.8 31.7L48.2 10.3M33.6 31.9L50.9 14.6M40.6 31.9L50.9 21.6M47.6 31.9L50.9 28.6" stroke-width="2.8"/>'
        '<rect class="lk" x="17.8" y="3.8" width="39.4" height="52.4" rx="8.2" stroke-width="3.6"/>'
        '<path class="lk" d="M2.5 45L13.5 45" stroke-width="5"/>'
        '<rect class="fs" x="22" y="37.5" width="14.8" height="15" rx="5"/>'
        '<rect class="fs" x="38.2" y="37.5" width="14.8" height="15" rx="5"/>'),
    "naked_pair": (
        '<rect class="fs" x="2" y="16.5" width="27" height="27" rx="8.1"/>'
        '<circle class="fi" cx="10.4" cy="24.9" r="3.6"/><circle class="fi" cx="20.6" cy="35.1" r="3.6"/>'
        '<rect class="fs" x="31" y="16.5" width="27" height="27" rx="8.1"/>'
        '<circle class="fi" cx="39.4" cy="24.9" r="3.6"/><circle class="fi" cx="49.6" cy="35.1" r="3.6"/>'),
    "naked_triple": (
        '<rect class="fs" x="17.5" y="3" width="25" height="25" rx="7.5"/>'
        '<circle class="fi" cx="25.3" cy="10.8" r="3.4"/><circle class="fi" cx="34.8" cy="10.8" r="3.4"/>'
        '<rect class="fs" x="3.5" y="31" width="25" height="25" rx="7.5"/>'
        '<circle class="fi" cx="20.8" cy="38.8" r="3.4"/><circle class="fi" cx="11.3" cy="48.3" r="3.4"/>'
        '<rect class="fs" x="31.5" y="31" width="25" height="25" rx="7.5"/>'
        '<circle class="fi" cx="39.3" cy="38.8" r="3.4"/><circle class="fi" cx="39.3" cy="48.3" r="3.4"/>'),
    "hidden_pair": (
        '<rect class="lk" x="3.7" y="18.2" width="23.6" height="23.6" rx="6.8" stroke-width="3.4"/>'
        '<circle class="fh" cx="15.5" cy="23.5" r="1.4"/><circle class="fh" cx="22" cy="23.5" r="1.4"/>'
        '<circle class="fh" cx="9" cy="30" r="1.4"/><circle class="fh" cx="22" cy="30" r="1.4"/>'
        '<circle class="fh" cx="9" cy="36.5" r="1.4"/><circle class="fh" cx="15.5" cy="36.5" r="1.4"/>'
        '<circle class="fh" cx="22" cy="36.5" r="1.4"/><circle class="fs" cx="9.6" cy="24.1" r="3.7"/>'
        '<circle class="fs" cx="16.2" cy="30.7" r="3.7"/>'
        '<rect class="lk" x="32.7" y="18.2" width="23.6" height="23.6" rx="6.8" stroke-width="3.4"/>'
        '<circle class="fh" cx="44.5" cy="23.5" r="1.4"/><circle class="fh" cx="51" cy="23.5" r="1.4"/>'
        '<circle class="fh" cx="38" cy="30" r="1.4"/><circle class="fh" cx="51" cy="30" r="1.4"/>'
        '<circle class="fh" cx="38" cy="36.5" r="1.4"/><circle class="fh" cx="44.5" cy="36.5" r="1.4"/>'
        '<circle class="fh" cx="51" cy="36.5" r="1.4"/><circle class="fs" cx="38.6" cy="24.1" r="3.7"/>'
        '<circle class="fs" cx="45.2" cy="30.7" r="3.7"/>'),
    "hidden_triple": (
        '<rect class="lk" x="19.2" y="4.7" width="21.6" height="21.6" rx="6.8" stroke-width="3.4"/>'
        '<circle class="fs" cx="25.5" cy="11" r="3.3"/><circle class="fs" cx="34.5" cy="11" r="3.3"/>'
        '<circle class="fs" cx="25.5" cy="20" r="3.3"/><circle class="fh" cx="34.5" cy="20" r="1.6"/>'
        '<rect class="lk" x="5.2" y="32.7" width="21.6" height="21.6" rx="6.8" stroke-width="3.4"/>'
        '<circle class="fs" cx="11.5" cy="39" r="3.3"/><circle class="fs" cx="20.5" cy="39" r="3.3"/>'
        '<circle class="fs" cx="11.5" cy="48" r="3.3"/><circle class="fh" cx="20.5" cy="48" r="1.6"/>'
        '<rect class="lk" x="33.2" y="32.7" width="21.6" height="21.6" rx="6.8" stroke-width="3.4"/>'
        '<circle class="fs" cx="39.5" cy="39" r="3.3"/><circle class="fs" cx="48.5" cy="39" r="3.3"/>'
        '<circle class="fs" cx="39.5" cy="48" r="3.3"/><circle class="fh" cx="48.5" cy="48" r="1.6"/>'),
    "xwing": (
        '<path class="lk" d="M11 11L49 49" stroke-width="6"/><path class="lk" d="M49 11L11 49" stroke-width="6"/>'
        '<rect class="fs" x="2.5" y="2.5" width="17" height="17" rx="5.8"/>'
        '<rect class="fs" x="40.5" y="2.5" width="17" height="17" rx="5.8"/>'
        '<rect class="fs" x="2.5" y="40.5" width="17" height="17" rx="5.8"/>'
        '<rect class="fs" x="40.5" y="40.5" width="17" height="17" rx="5.8"/>'),
    "swordfish": (
        '<path class="lk" d="M9 9L30 9L30 30L51 30L51 51L9 51L9 9" stroke-width="5"/>'
        '<rect class="fs" x="1.8" y="1.8" width="14.5" height="14.5" rx="4.9"/>'
        '<rect class="fs" x="22.8" y="1.8" width="14.5" height="14.5" rx="4.9"/>'
        '<rect class="fs" x="22.8" y="22.8" width="14.5" height="14.5" rx="4.9"/>'
        '<rect class="fs" x="43.8" y="22.8" width="14.5" height="14.5" rx="4.9"/>'
        '<rect class="fs" x="43.8" y="43.8" width="14.5" height="14.5" rx="4.9"/>'
        '<rect class="fs" x="1.8" y="43.8" width="14.5" height="14.5" rx="4.9"/>'),
    "skyscraper": (
        '<path class="lk" d="M4 56L56 56" stroke-width="5"/>'
        '<rect class="fk" x="9" y="17" width="16" height="40" rx="5"/>'
        '<rect class="fk" x="35" y="3" width="16" height="54" rx="5"/>'
        '<rect class="fs" x="9" y="17" width="16" height="15" rx="5"/>'
        '<rect class="fs" x="35" y="3" width="16" height="15" rx="5"/>'),
    "xy_wing": (
        '<path class="lk" d="M9 14L30 46L51 14" stroke-width="6"/>'
        '<rect class="fs" x="1.5" y="6.5" width="15" height="15" rx="5.1"/>'
        '<rect class="fs" x="43.5" y="6.5" width="15" height="15" rx="5.1"/>'
        '<rect class="fs" x="21" y="36" width="18" height="18" rx="6.1"/>'
        '<circle class="fi" cx="30" cy="45" r="3.6"/>'),
    "unique_rect": (
        '<rect class="lk" x="11" y="15" width="38" height="30" rx="4" stroke-width="5"/>'
        '<rect class="fs" x="2.5" y="6.5" width="17" height="17" rx="5.8"/>'
        '<rect class="fs" x="40.5" y="6.5" width="17" height="17" rx="5.8"/>'
        '<rect class="fs" x="2.5" y="36.5" width="17" height="17" rx="5.8"/>'
        '<rect class="fb" x="40.5" y="36.5" width="17" height="17" rx="5.8"/>'
        '<rect class="ls" x="42.7" y="38.7" width="12.6" height="12.6" rx="3.5999999999999996" stroke-width="4.4"/>'),
    "bug": (
        '<rect class="fk" x="4" y="4.5" width="4.8" height="10.5" rx="2.4"/>'
        '<rect class="fk" x="10.4" y="4.5" width="4.8" height="10.5" rx="2.4"/>'
        '<rect class="fk" x="24.5" y="4.5" width="4.8" height="10.5" rx="2.4"/>'
        '<rect class="fk" x="30.9" y="4.5" width="4.8" height="10.5" rx="2.4"/>'
        '<rect class="fk" x="45" y="4.5" width="4.8" height="10.5" rx="2.4"/>'
        '<rect class="fk" x="51.4" y="4.5" width="4.8" height="10.5" rx="2.4"/>'
        '<rect class="fk" x="4" y="25" width="4.8" height="10.5" rx="2.4"/>'
        '<rect class="fk" x="10.4" y="25" width="4.8" height="10.5" rx="2.4"/>'
        '<rect class="fk" x="45" y="25" width="4.8" height="10.5" rx="2.4"/>'
        '<rect class="fk" x="51.4" y="25" width="4.8" height="10.5" rx="2.4"/>'
        '<rect class="fk" x="4" y="45.5" width="4.8" height="10.5" rx="2.4"/>'
        '<rect class="fk" x="10.4" y="45.5" width="4.8" height="10.5" rx="2.4"/>'
        '<rect class="fk" x="24.5" y="45.5" width="4.8" height="10.5" rx="2.4"/>'
        '<rect class="fk" x="30.9" y="45.5" width="4.8" height="10.5" rx="2.4"/>'
        '<rect class="fk" x="45" y="45.5" width="4.8" height="10.5" rx="2.4"/>'
        '<rect class="fk" x="51.4" y="45.5" width="4.8" height="10.5" rx="2.4"/>'
        '<rect class="fs" x="20.6" y="20.7" width="19" height="19" rx="6.5"/>'),
    "finned": (
        '<path class="lk" d="M10 17L40 49" stroke-width="6"/><path class="lk" d="M40 17L10 49" stroke-width="6"/>'
        '<rect class="fs" x="2" y="9" width="16" height="16" rx="5.4"/>'
        '<rect class="fs" x="32" y="9" width="16" height="16" rx="5.4"/>'
        '<rect class="fs" x="2" y="41" width="16" height="16" rx="5.4"/>'
        '<rect class="fs" x="32" y="41" width="16" height="16" rx="5.4"/>'
        '<path class="fs ls" d="M42 11.500h13.500q-1.5 8-10 10z" stroke-width="4"/>'),
    "kite": (
        '<path class="lk" d="M24 13.5L52 13.5" stroke-width="4.6"/>'
        '<path class="lk" d="M13.5 24L13.5 52" stroke-width="4.6"/>'
        '<rect class="lk" x="3.8" y="3.8" width="30.4" height="30.4" rx="8.2" stroke-width="3.6"/>'
        '<rect class="fs" x="19.3" y="7.3" width="12.5" height="12.5" rx="4.3"/>'
        '<rect class="fs" x="7.3" y="19.3" width="12.5" height="12.5" rx="4.3"/>'
        '<rect class="fs" x="45.5" y="7" width="13" height="13" rx="4.4"/>'
        '<rect class="fs" x="7" y="45.5" width="13" height="13" rx="4.4"/>'),
    "empty_rect": (
        '<rect class="lk" x="3.9" y="3.9" width="52.2" height="52.2" rx="11.1" stroke-width="3.8"/>'
        '<path class="ls" d="M16 15L16 44L45 44" stroke-width="12"/>'
        '<rect class="lh" x="29" y="12" width="19" height="17" rx="5" stroke-width="2.4" stroke-dasharray="3.2 4.6"/>'),
    "colouring": (
        '<path class="lk" d="M10 12L36 12L36 34L12 50" stroke-width="4.6"/>'
        '<path class="lk" d="M36 34L51 50" stroke-width="4.6"/><circle class="fs" cx="10" cy="12" r="8"/>'
        '<circle class="fs" cx="36" cy="34" r="8"/><circle class="fb" cx="36" cy="12" r="8"/>'
        '<circle class="ls" cx="36" cy="12" r="6.2" stroke-width="3.6"/>'
        '<circle class="fb" cx="12" cy="50" r="8"/>'
        '<circle class="ls" cx="12" cy="50" r="6.2" stroke-width="3.6"/>'
        '<circle class="fb" cx="51" cy="50" r="8"/>'
        '<circle class="ls" cx="51" cy="50" r="6.2" stroke-width="3.6"/>'),
    "w_wing": (
        '<path class="lk" d="M9 13L19 48L30 20L41 48L51 13" stroke-width="6"/>'
        '<rect class="fs" x="1.5" y="5.5" width="15" height="15" rx="5.1"/>'
        '<rect class="fs" x="43.5" y="5.5" width="15" height="15" rx="5.1"/>'
        '<circle class="fs" cx="19" cy="48" r="5.6"/><circle class="fs" cx="41" cy="48" r="5.6"/>'),
    "xy_chain": (
        '<path class="lk" d="M10 14L31 14L31 45L50 45" stroke-width="4.6"/>'
        '<rect class="fs" x="1" y="5" width="18" height="18" rx="6"/>'
        '<rect class="fi" x="10.6" y="9" width="5" height="10" rx="2.5"/>'
        '<rect class="fs" x="21.5" y="5" width="18" height="18" rx="6"/>'
        '<rect class="fi" x="31.1" y="9" width="5" height="10" rx="2.5"/>'
        '<rect class="fs" x="21.5" y="36" width="18" height="18" rx="6"/>'
        '<rect class="fi" x="31.1" y="40" width="5" height="10" rx="2.5"/>'
        '<rect class="fs" x="41" y="36" width="18" height="18" rx="6"/>'
        '<rect class="fi" x="50.6" y="40" width="5" height="10" rx="2.5"/>'),
    "aic": (
        '<path class="lk" d="M30 7.5L49.5 18.8" stroke-width="6"/>'
        '<path class="lk" d="M49.5 18.8L49.5 41.3" stroke-width="3" stroke-dasharray=".1 5.4"/>'
        '<path class="lk" d="M49.5 41.3L30 52.5" stroke-width="6"/>'
        '<path class="lk" d="M30 52.5L10.5 41.3" stroke-width="3" stroke-dasharray=".1 5.4"/>'
        '<path class="lk" d="M10.5 41.3L10.5 18.8" stroke-width="6"/>'
        '<path class="lk" d="M10.5 18.8L30 7.5" stroke-width="3" stroke-dasharray=".1 5.4"/>'
        '<circle class="fs" cx="30" cy="7.5" r="6.4"/><circle class="fs" cx="49.5" cy="18.8" r="6.4"/>'
        '<circle class="fs" cx="49.5" cy="41.3" r="6.4"/><circle class="fs" cx="30" cy="52.5" r="6.4"/>'
        '<circle class="fs" cx="10.5" cy="41.3" r="6.4"/><circle class="fs" cx="10.5" cy="18.8" r="6.4"/>'),
}

ICONS = {
    "undo": (
        '<path d="M9 8.5h6a4.9 4.9 0 0 1 0 9.8H8"/>'
        '<path d="M9 5.2v6.6L4.3 8.5z" fill="#000" stroke="#000" stroke-width="2"/>'),
    "redo": (
        '<path d="M15 8.5H9a4.9 4.9 0 0 0 0 9.8h7"/>'
        '<path d="M15 5.2v6.6l4.7-3.3z" fill="#000" stroke="#000" stroke-width="2"/>'),
    "erase": (
        '<path d="M5 21.5h14"/>'
        '<g transform="rotate(-45 12 10)"><rect x="4.2" y="5.8" width="15.6" height="8.6" rx="3"/><path d="M7.2 5.8H12v8.6H7.2a3 3 0 0 1-3-3V8.8a3 3 0 0 1 3-3z" fill="#000"/></g>'),
    "highlight": (
        '<path fill="#000" stroke="none" fill-rule="evenodd" d="M8.7 2.5h6.6a6.2 6.2 0 0 1 6.2 6.2v6.6a6.2 6.2 0 0 1-6.2 6.2H8.7a6.2 6.2 0 0 1-6.2-6.2V8.7a6.2 6.2 0 0 1 6.2-6.2z"/>'),
    "crossoff": (
        '<rect x="4.2" y="4.2" width="15.6" height="15.6" rx="5"/><path d="M3 21 21 3"/>'),
    "autofill": (
        '<circle cx="5" cy="5" r="2.3" fill="#000" stroke="none"/>'
        '<circle cx="12" cy="5" r="2.3" fill="#000" stroke="none"/>'
        '<circle cx="19" cy="5" r="2.3" fill="#000" stroke="none"/>'
        '<circle cx="5" cy="12" r="2.3" fill="#000" stroke="none"/>'
        '<circle cx="12" cy="12" r="2.3" fill="#000" stroke="none"/>'
        '<circle cx="19" cy="12" r="2.3" fill="#000" stroke="none"/>'
        '<circle cx="5" cy="19" r="2.3" fill="#000" stroke="none"/>'
        '<circle cx="12" cy="19" r="2.3" fill="#000" stroke="none"/>'
        '<circle cx="19" cy="19" r="2.3" fill="#000" stroke="none"/>'),
    "autoclear": (
        '<rect x="8.4" y="8.4" width="7.2" height="7.2" rx="2.6" fill="#000" stroke="none"/>'
        '<circle cx="12" cy="1.8" r="1.15" fill="#000" stroke="none"/>'
        '<circle cx="12" cy="5.2" r="1.15" fill="#000" stroke="none"/>'
        '<circle cx="12" cy="18.8" r="1.15" fill="#000" stroke="none"/>'
        '<circle cx="12" cy="22.2" r="1.15" fill="#000" stroke="none"/>'
        '<circle cx="1.8" cy="12" r="1.15" fill="#000" stroke="none"/>'
        '<circle cx="5.2" cy="12" r="1.15" fill="#000" stroke="none"/>'
        '<circle cx="18.8" cy="12" r="1.15" fill="#000" stroke="none"/>'
        '<circle cx="22.2" cy="12" r="1.15" fill="#000" stroke="none"/>'),
    "pause": (
        '<rect x="5.6" y="4" width="4.8" height="16" rx="2.4" fill="#000" stroke="none"/>'
        '<rect x="13.6" y="4" width="4.8" height="16" rx="2.4" fill="#000" stroke="none"/>'),
    "play": (
        '<path d="M8 6.2 17.6 12 8 17.8z" fill="#000" stroke="#000" stroke-width="4"/>'),
    "newgame": (
        '<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5.2"/><path d="M12 4v16M4 12h16"/>'
        '<path d="M12 12h8.4v3.2a5.2 5.2 0 0 1-5.2 5.2H12z" fill="#000"/>'),
    "share": (
        '<path d="M5 11.5v5.8a3.5 3.5 0 0 0 3.5 3.5h7a3.5 3.5 0 0 0 3.5-3.5v-5.8M12 15V7"/>'
        '<path d="M12 3.4l3.4 4H8.6z" fill="#000" stroke="#000" stroke-width="2"/>'),
    "shot": (
        '<path d="M3 8V7a4 4 0 0 1 4-4h1M16 3h1a4 4 0 0 1 4 4v1M21 16v1a4 4 0 0 1-4 4h-1M8 21H7a4 4 0 0 1-4-4v-1"/>'
        '<rect x="7.8" y="7.8" width="8.4" height="8.4" rx="2.9" fill="#000" stroke="none"/>'),
    "typein": (
        '<rect x="2.2" y="5" width="19.6" height="14" rx="4.6"/>'
        '<circle cx="7" cy="10" r="1.4" fill="#000" stroke="none"/>'
        '<circle cx="12" cy="10" r="1.4" fill="#000" stroke="none"/>'
        '<circle cx="17" cy="10" r="1.4" fill="#000" stroke="none"/><path d="M8.6 14.7h6.8"/>'),
    "settings": (
        '<path d="M3 7.2h18M3 16.8h18"/><circle cx="15.4" cy="7.2" r="3.7" fill="#000" stroke="none"/>'
        '<circle cx="8.6" cy="16.8" r="3.7" fill="#000" stroke="none"/>'),
    "day": (
        '<circle cx="12" cy="12" r="4.4" fill="#000" stroke="none"/>'
        '<path d="M12 2v2.6M12 19.4V22M2 12h2.6M19.4 12H22"/>'),
    "night": (
        '<path d="M13 4a8.3 8.3 0 1 0 7 11.6A8 8 0 0 1 13 4z" fill="#000" stroke="#000" stroke-width="2"/>'),
    "learn": (
        '<path d="M12 6C9.5 4.3 6.5 4 3 4.4v14.2c3.5-.4 6.5-.1 9 1.6 2.5-1.7 5.5-2 9-1.6V4.4C17.5 4 14.5 4.3 12 6z"/>'
        '<path d="M12 6c2.5-1.7 5.5-2 9-1.6v14.2c-3.5-.4-6.5-.1-9 1.6z" fill="#000"/>'),
    "practise": (
        '<circle cx="12" cy="12" r="9"/>'
        '<rect x="8.3" y="8.3" width="7.4" height="7.4" rx="2.6" fill="#000" stroke="none"/>'),
    "board": (
        '<rect x="2.4" y="2.4" width="8.8" height="8.8" rx="3" fill="#000" stroke="none"/>'
        '<path d="M17.2 2.4a4.4 4.4 0 1 1 0 8.8h-3.7a.7.7 0 0 1-.7-.7V6.8a4.4 4.4 0 0 1 4.4-4.4zM17.2 21.6a4.4 4.4 0 1 0 0-8.8h-3.7a.7.7 0 0 0-.7.7v3.7a4.4 4.4 0 0 0 4.4 4.4z" fill="#000" stroke="none"/>'
        '<rect x="3.4" y="13.8" width="6.8" height="6.8" rx="2.3"/>'),
    "check": (
        '<circle cx="10" cy="10" r="7.2"/><path d="m16 16 5 5" stroke-width="3.2"/>'
        '<rect x="7.2" y="7.2" width="5.6" height="5.6" rx="2" fill="#000" stroke="none"/>'),
    "system": (
        '<circle cx="12" cy="12" r="8.4"/><path d="M12 3.6a8.4 8.4 0 0 1 0 16.8z" fill="#000" stroke="none"/>'),
    "settled": (
        '<mask id="a"><path fill="#fff" stroke="none" d="M0 0h24v24H0z"/><path d="m7 12.6 3.6 3.5L17 8.6" stroke="#000" stroke-width="2.8"/></mask>'
        '<rect x="1.8" y="1.8" width="20.4" height="20.4" rx="6.8" fill="#000" stroke="none" mask="url(#a)"/>'),
    "fails": (
        '<rect x="3.1" y="3.1" width="17.8" height="17.8" rx="5.8" stroke="#000" stroke-width="2.6"/>'
        '<path d="m8.6 8.6 6.8 6.8m0-6.8-6.8 6.8" stroke="#000" stroke-width="2.8"/>'),
    "yours": (
        '<rect x="3.1" y="3.1" width="17.8" height="17.8" rx="5.8" stroke="#000" stroke-width="2.6" stroke-dasharray="2.6 5.03"/>'
        '<rect x="8.6" y="8.6" width="6.8" height="6.8" rx="2.4" fill="#000" stroke="none"/>'),
}

# What a page calls a pattern, where that isn't the engine's name with a hyphen in it.
AKA = {"x-wing": "xwing", "unique-rectangle": "unique_rect", "finned-fish": "finned", "empty-rectangle": "empty_rect"}


def key(page_id):
    return AKA.get(page_id, page_id.replace("-", "_"))


def sign(page_id, cls=""):
    """One sign, as the page's own id for the pattern names it. The page carries
       the drawing once, in sheet(), however many times it shows it."""
    return '<svg class="sign%s" viewBox="0 0 60 60" aria-hidden="true"><use href="#sg-%s"/></svg>' % (
        " " + cls if cls else "", key(page_id))


def sheet(page_ids):
    """The drawings a page's signs point to, out of sight."""
    return '<svg width="0" height="0" style="position:absolute" aria-hidden="true">%s</svg>' % "".join(
        '<symbol id="sg-%s" viewBox="0 0 60 60">%s</symbol>' % (k, SIGNS[k]) for k in dict.fromkeys(map(key, page_ids)))


def icon(name):
    assert name in ICONS, name
    return '<i class="ic ic-%s" aria-hidden="true"></i>' % name


JS = """/* signs.js: one drawing for each pattern. Written by tools/signs.py, which says
   how they are made; change it there. */
(function (root) {
  'use strict';
  const SIGN = %s;
  /* As markup, to go in beside a name. */
  const sign = id => (id in SIGN ? '<svg class="sign" viewBox="0 0 60 60" aria-hidden="true">' + SIGN[id] + '</svg>' : '');
  root.SudokuSigns = { sign };
})(typeof window !== 'undefined' ? window : globalThis);
"""

CSS = """/* The icons, as masks: the shape is here and the colour is the text's. Written by
   tools/signs.py; change them there. */
.ic{
  display:inline-block;flex:none;width:20px;height:20px;background:currentColor;
  -webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat;
}
@media (forced-colors:active){.ic{forced-color-adjust:none;background:CanvasText}}
%s
"""


def data(body):
    svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" '
           'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">%s</svg>' % body).replace('"', "'")
    return 'url("data:image/svg+xml,%s")' % quote(svg, safe=" '=/:;,.()-+!*$&?@~_")


def main():
    signs = "{\n%s\n  }" % ",\n".join("    %s: %s" % (k, json.dumps(v).replace('\\"', "'").replace('"', "`"))
                                     for k, v in SIGNS.items())
    open("../assets/js/signs.js", "w").write(JS % signs)
    open("../assets/css/marks.css", "w").write(CSS % "\n".join(".ic-%s{--ic:%s}" % (k, data(v)) for k, v in ICONS.items()))


if __name__ == "__main__":
    main()
