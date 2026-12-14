# Fix encoding (cp1251 -> utf-8) and rename ceny->uslugi across html/md/js/json
import os

root = r'C:\Users\val\Desktop\QODE\mimibrows'
exts = ('.html', '.md', '.js', '.json', '.css')

for dirpath, dirs, files in os.walk(root):
    if '.git' in dirpath:
        continue
    for fn in files:
        if not fn.lower().endswith(exts):
            continue
        p = os.path.join(dirpath, fn)
        b = open(p, 'rb').read()
        # try utf-8 first; if it has replacement-like mojibake patterns from bad roundtrip, read as cp1251
        # The bad roundtrip produced sequences like "����?�<" which are valid UTF-8 chars but nonsense.
        # Detect by: if file decodes as utf-8 but contains '�' (U+FFFD replacement) or common mojibake markers
        try:
            t = b.decode('utf-8')
        except UnicodeDecodeError:
            t = b.decode('cp1251')
        # If it contains typical mojibake from cp1251-read-as-utf8-then-saved-as-utf8, re-read original approach not possible.
        # But our broken files have lots of '�' and '?' combos. Easier: for pages that look broken, read as cp1251 from original? not available.
        # Instead detect: if it contains '����' or '�?' patterns heavily, it's broken.
        broken_markers = ['����', '�?�', '��?']
        is_broken = sum(t.count(m) for m in broken_markers) > 5

        if is_broken:
            # try to recover by interpreting the utf-8 bytes as latin1 then as cp1251
            try:
                recovered = b.decode('utf-8').encode('latin1').decode('cp1251')
                # sanity check: recovered should have Cyrillic
                if any('\u0400' <= c <= '\u04FF' for c in recovered):
                    t = recovered
                    print('RECOVERED:', p)
                else:
                    print('BROKEN-UNRECOVERED:', p)
            except Exception as e:
                print('BROKEN-ERR:', p, e)

        orig = t
        t = t.replace('pages/ceny.html', 'pages/uslugi.html')
        t = t.replace('ceny.html', 'uslugi.html')
        t = t.replace('pages/ceny', 'pages/uslugi')
        # nav/link label replacements
        t = t.replace('>Цены<', '>Услуги<')
        t = t.replace('>цены<', '>услуги<')
        t = t.replace('Смотреть цены', 'Смотреть услуги')
        t = t.replace('прайс (из таблицы)', 'услуги и цены')

        if t != orig or is_broken:
            with open(p, 'w', encoding='utf-8', newline='\n') as f:
                f.write(t)
            print('WROTE:', p)
