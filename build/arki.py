"""Workshop gallery and entrance photo."""
import re

from . import data as D

esc = D.esc
_SHORT = re.compile(r"(?<![\w-])([А-Яа-яЁё]{1,2}) ")


def nb(text):
    """Escaped text with a no-break space after one- and two-letter words, so «в», «с», «на» never end a line."""
    return _SHORT.sub("\\1\u00a0", esc(text))


# (photo for the lightbox, arch crop, alt, label, caption) — captions only name what is visible in the photo
INSIDE = [
    ("workshop", "workshop", "Ремонтный зал автосервиса Гараж: стальные колонны, балки перекрытия и подъёмники",
     "Ремонтный зал", "Стальные колонны и балки, кирпич в глубине зала"),
    ("office-arches", "office", "Офис автосервиса Гараж: арочные окна в кирпичной стене и чёрные лампы-купола над столами",
     "Офис", "Арочные окна и лампы-купола над столами"),
    ("office-niche-lamps", "niche", "Ниша в кирпичной стене с автомобильными мелочами",
     "Ниша в стене", "Кирпичная кладка, в нише\u00a0— автомобильные мелочи"),
    ("v8-table", "v8", "Журнальный столик со стеклянной столешницей на блоке двигателя V8",
     "Столик V8", "Стеклянная столешница на блоке двигателя с поршнями"),
]


def _arch(i, full, crop, alt, label, caption):
    return f"""<figure class="arch" style="--i:{i}">
        <div class="arch__opening">
          <a class="arch__win" href="/assets/img/real/{full}.webp" data-lightbox="inside">
            <img class="arch__img" src="/assets/img/real/arch/{crop}.webp" alt="{esc(alt)}" width="640" height="1120" loading="lazy" decoding="async">
            <span class="arch__veil" aria-hidden="true"></span>
          </a>
        </div>
        <figcaption class="arch__cap"><span class="arch__n">{i + 1:02d}</span><b>{nb(label)}</b><span>{nb(caption)}</span></figcaption>
      </figure>"""


INSIDE_ASIDE = "Нажмите на фотографию, чтобы рассмотреть её крупнее."
DOOR_CAPTION = "Кирпичное здание, ворота в чёрном портале, над ними вывеска GARAGE TEAM"


def inside_section(lamp=""):
    """lamp: a pendant hanging over the heading (home.py passes svet.mini(), which lights up with the heading's .reveal)."""
    arches = "".join(_arch(i, *row) for i, row in enumerate(INSIDE))
    return f"""<section class="section inside" id="inside" aria-labelledby="inside-title">
  <div class="wrap">
    <div class="sec-head reveal{" svet-lit" if lamp else ""}">
      {lamp}
      <div><p class="eyebrow">// Красная слобода, 9</p><h2 class="h2 sec-head__title" id="inside-title">Как у нас</h2></div>
      <p class="sec-head__aside">{nb(INSIDE_ASIDE)}</p>
    </div>
    <div class="inside__row" data-arcade>
      {arches}
    </div>
    <p class="inside__tour"><a class="btn btn--ghost" href="/tour/">Осмотреть офис в 360°</a></p>
  </div>
</section>"""


def door():
    return f"""<figure class="arch arch--door reveal" style="--d:120ms">
      <div class="arch__opening">
        <div class="arch__win">
          <picture><source media="(max-width: 900px)" srcset="/assets/img/real/arch/facade.webp"><img class="arch__img" src="/assets/img/real/arch/facade-tall.webp" alt="Фасад автосервиса Гараж: кирпичное здание, чёрный портал ворот и вывеска Garage Team над ними" width="560" height="1005" loading="lazy" decoding="async"></picture>
        </div>
      </div>
      <figcaption class="arch__cap"><span class="arch__n">Ориентир</span><span>{nb(DOOR_CAPTION)}</span></figcaption>
    </figure>"""
