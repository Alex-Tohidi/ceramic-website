import os, sys, shutil
import gen, cards
OUT = sys.argv[1]
for d in ["logo", "card"]: os.makedirs(os.path.join(OUT, d), exist_ok=True)
for theme, ink in (("dark", "#ebe5da"), ("light", "#16140f")):
    m = gen.build(ink)
    open(f"{OUT}/logo/vault-mark-{theme}.svg", "w").write(m["vault_mark"])
    open(f"{OUT}/logo/vault-lockup-{theme}.svg", "w").write(m["vault_lockup"])
marks = gen.build(cards.INK_D)
for b, tag in ((0.0, "trim"), (3.0, "print-3mm-bleed")):
    cards.BLEED = b
    open(f"{OUT}/card/card-front-{tag}.svg", "w").write(cards.front("vault", marks))
    open(f"{OUT}/card/card-back-{tag}.svg", "w").write(cards.back("vault", marks))
