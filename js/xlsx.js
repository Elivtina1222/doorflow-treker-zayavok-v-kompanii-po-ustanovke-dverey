/* ============================================================
   Минимальный генератор .xlsx без внешних библиотек.
   Формирует реестр бухгалтера (openpyxl на сервере в MVP
   заменён клиентским генератором OOXML).
   ============================================================ */
(function () {
  'use strict';

  const enc = new TextEncoder();

  function crc32(bytes) {
    let c = ~0;
    for (let i = 0; i < bytes.length; i++) {
      c ^= bytes[i];
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return (~c) >>> 0;
  }

  function u16(v) { return [v & 255, (v >>> 8) & 255]; }
  function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }

  function zipStore(entries) {
    const chunks = [];
    const central = [];
    let offset = 0;

    // 01.01.2026 12:00 — фиксированная дата, чтобы файл был детерминированным
    const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;
    const dosTime = (12 << 11) | (0 << 5) | 0;

    entries.forEach(entry => {
      const name = enc.encode(entry.name);
      const data = entry.data instanceof Uint8Array ? entry.data : enc.encode(String(entry.data));
      const crc = crc32(data);

      const local = [].concat(
        u32(0x04034b50), u16(20), u16(0x0800), u16(0),
        u16(dosTime), u16(dosDate),
        u32(crc), u32(data.length), u32(data.length),
        u16(name.length), u16(0)
      );
      const localHeader = new Uint8Array(local);
      chunks.push(localHeader, name, data);

      const cd = [].concat(
        u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0),
        u16(dosTime), u16(dosDate),
        u32(crc), u32(data.length), u32(data.length),
        u16(name.length), u16(0), u16(0), u16(0), u16(0),
        u32(0), u32(offset)
      );
      const cdHeader = new Uint8Array(cd);
      central.push(cdHeader, name);

      offset += localHeader.length + name.length + data.length;
    });

    const centralSize = central.reduce((n, c) => n + c.length, 0);
    const end = new Uint8Array([].concat(
      u32(0x06054b50), u16(0), u16(0),
      u16(entries.length), u16(entries.length),
      u32(centralSize), u32(offset), u16(0)
    ));

    return new Blob([...chunks, ...central, end], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
  }

  function xesc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  function colName(index) {
    let s = '';
    let n = index + 1;
    while (n > 0) {
      const m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function inlineCell(ref, value, style) {
    return `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${xesc(value)}</t></is></c>`;
  }

  function numberCell(ref, value, style) {
    return `<c r="${ref}" s="${style}"><v>${Number(value) || 0}</v></c>`;
  }

  function buildRegistryXlsx(rows, meta) {
    const headers = [
      '№', 'Дата', 'Источник', 'Клиент', 'Адрес', 'Тип',
      'Статус', 'Бригада', 'Номер договора', 'Сумма с НДС', 'Счёт (оплата)'
    ];
    const widths = [7, 12, 12, 24, 34, 12, 16, 24, 18, 16, 22];
    const moneyStyle = 2;
    const textStyle = 3;

    const sheetRows = [];
    const lastCol = colName(headers.length - 1);

    sheetRows.push(`<row r="1" ht="30" customHeight="1"><c r="A1" t="inlineStr" s="4"><is><t>Реестр заявок · договоры и оплаты</t></is></c></row>`);
    sheetRows.push(`<row r="2" ht="20" customHeight="1"><c r="A2" t="inlineStr" s="5"><is><t>${xesc(meta.subtitle || '')}</t></is></c></row>`);
    sheetRows.push(`<row r="3" ht="34" customHeight="1">${headers.map((h, i) => inlineCell(colName(i) + '3', h, 1)).join('')}</row>`);

    rows.forEach((r, i) => {
      const rowNo = i + 4;
      const cells = [
        inlineCell('A' + rowNo, r.num, textStyle),
        inlineCell('B' + rowNo, r.date, textStyle),
        inlineCell('C' + rowNo, r.source, textStyle),
        inlineCell('D' + rowNo, r.client, textStyle),
        inlineCell('E' + rowNo, r.address, textStyle),
        inlineCell('F' + rowNo, r.type, textStyle),
        inlineCell('G' + rowNo, r.status, textStyle),
        inlineCell('H' + rowNo, r.brigade || '—', textStyle),
        inlineCell('I' + rowNo, r.contractNumber || '—', textStyle),
        numberCell('J' + rowNo, r.amount || 0, moneyStyle),
        inlineCell('K' + rowNo, r.payment, textStyle)
      ].join('');
      sheetRows.push(`<row r="${rowNo}" ht="20" customHeight="1">${cells}</row>`);
    });

    const totalRow = rows.length + 4;
    const total = rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
    sheetRows.push(`<row r="${totalRow}" ht="22" customHeight="1">${inlineCell('A' + totalRow, 'Итого', 6)}${inlineCell('H' + totalRow, rows.length + ' дог.', 6)}${numberCell('J' + totalRow, total, 7)}${inlineCell('K' + totalRow, '', 6)}</row>`);

    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="A1:${lastCol}${totalRow}"/>
  <sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A4" sqref="A4"/></sheetView></sheetViews>
  <sheetFormatPr defaultRowHeight="18"/>
  <cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>
  <sheetData>${sheetRows.join('')}</sheetData>
  <autoFilter ref="A3:${lastCol}${Math.max(3, totalRow - 1)}"/>
  <printOptions horizontalCentered="1"/>
  <pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>
  <pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0&quot; ₽&quot;"/></numFmts>
  <fonts count="4">
    <font><sz val="11"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="16"/><color rgb="FF0F172A"/><name val="Calibri"/><family val="2"/></font>
    <font><sz val="10"/><color rgb="FF64748B"/><name val="Calibri"/><family val="2"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border><left style="thin"><color rgb="FFE2E8F0"/></left><right style="thin"><color rgb="FFE2E8F0"/></right><top style="thin"><color rgb="FFE2E8F0"/></top><bottom style="thin"><color rgb="FFE2E8F0"/></bottom><diagonal/></border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="8">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="right"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

    const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <workbookPr/>
  <bookViews><workbookView xWindow="0" yWindow="0" windowWidth="18000" windowHeight="9000"/></bookViews>
  <sheets><sheet name="Реестр" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

    const workbookRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

    const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

    return zipStore([
      { name: '[Content_Types].xml', data: contentTypes },
      { name: '_rels/.rels', data: rootRels },
      { name: 'xl/workbook.xml', data: workbookXml },
      { name: 'xl/_rels/workbook.xml.rels', data: workbookRels },
      { name: 'xl/styles.xml', data: stylesXml },
      { name: 'xl/worksheets/sheet1.xml', data: sheetXml }
    ]);
  }

  function buildCsv(rows) {
    const head = ['№', 'Дата', 'Источник', 'Клиент', 'Адрес', 'Тип', 'Статус', 'Бригада', 'Номер договора', 'Сумма с НДС', 'Счёт (оплата)'];
    const data = rows.map(r => [
      r.num, r.date, r.source, r.client, r.address, r.type, r.status,
      r.brigade || '', r.contractNumber || '', r.amount || 0, r.payment
    ]);
    const body = [head, ...data].map(line => line.map(cell => {
      const s = String(cell == null ? '' : cell);
      return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(';')).join('\r\n');
    return new Blob(['\ufeff' + body], { type: 'text/csv;charset=utf-8' });
  }

  window.RegistryXlsx = { build: buildRegistryXlsx, buildCsv };
})();
