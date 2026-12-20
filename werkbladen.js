// Werkbladen worden volledig op het apparaat van de gebruiker gemaakt.
(function () {
  'use strict';

  const MAX = { 1: 20, 2: 50, 3: 100 };
  const FORM = document.getElementById('worksheets-form');
  const STATUS = document.getElementById('worksheets-status');
  const LEVEL = document.getElementById('worksheets-level');
  const R = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
  const pick = values => values[R(0, values.length - 1)];
  const shuffle = values => values.map(value => ({ value, sort: Math.random() }))
    .sort((a, b) => a.sort - b.sort).map(item => item.value);

  function makeRoute(size, length) {
    const candidates = [];
    for (let a = 0; a < size * size; a++) {
      for (let b = 0; b < size * size; b++) {
        const distance = Math.abs(a % size - b % size) +
          Math.abs(Math.floor(a / size) - Math.floor(b / size));
        if (distance === length) candidates.push([a, b]);
      }
    }
    const [start, finish] = pick(candidates);
    const dx = (finish % size) - (start % size);
    const dy = Math.floor(finish / size) - Math.floor(start / size);
    const steps = shuffle([
      ...Array(Math.abs(dx)).fill(dx > 0 ? 'R' : 'L'),
      ...Array(Math.abs(dy)).fill(dy > 0 ? 'D' : 'U')
    ]);
    let position = start;
    const path = [start];
    steps.forEach(step => {
      position += step === 'R' ? 1 : step === 'L' ? -1 : step === 'D' ? size : -size;
      path.push(position);
    });
    const obstacles = shuffle(Array.from({ length: size * size }, (_, i) => i)
      .filter(i => !path.includes(i))).slice(0, 3);
    return { size, start, finish, steps, path, obstacles };
  }

  function makeModel(level, previousTotal) {
    if (!Object.prototype.hasOwnProperty.call(MAX, level)) throw new Error('Ongeldig niveau.');
    const max = MAX[level];
    const splitMinimum = level === 1 ? 4 : level === 2 ? 8 : 10;
    const splitMaximum = level === 1 ? 8 : level === 2 ? 12 : 15;
    const possibleTotals = Array.from({ length: splitMaximum - splitMinimum + 1 },
      (_, i) => splitMinimum + i).filter(value => value !== previousTotal);
    const firstTotal = pick(possibleTotals);
    const splits = Array.from({ length: 5 }, (_, i) => {
      const total = i === 0 ? firstTotal : R(splitMinimum, splitMaximum);
      return { total, known: R(Math.max(1, total - 9), Math.min(6, total - 1)) };
    });
    const dice = Array.from({ length: 6 }, () =>
      Array.from({ length: level }, () => R(1, 6)));
    const patternLengths = level === 1 ? [2] : level === 2 ? [3, 4] : [4, 5];
    const patterns = Array.from({ length: 5 }, () =>
      shuffle([0, 1, 2, 3, 4]).slice(0, pick(patternLengths)));
    const routeSize = level === 3 ? 5 : 4;
    const routeLength = () => level === 1 ? 4 : level === 2 ? R(5, 6) : R(6, 8);
    const routes = Array.from({ length: 4 }, () => makeRoute(routeSize, routeLength()));
    const wallet = [1, 1, 1, 2, 2, 5, ...(level >= 2 ? [10, 20] : []),
      ...(level === 3 ? [50] : [])];
    const walletMax = wallet.reduce((a, b) => a + b, 0);
    let reachable = [0];
    wallet.forEach(value => { reachable = [...new Set([...reachable, ...reachable.map(sum => sum + value)])]; });
    const payablePrices = reachable.filter(value => value >= 3 && value < walletMax && value <= max);
    const prices = Array.from({ length: 5 }, () => pick(payablePrices));
    const shopPrices = Array.from({ length: 5 }, () => R(3, max));
    const fill = Array.from({ length: 5 }, () => {
      const target = 10 * R(1, max / 10);
      return { target, known: target - R(1, 9) };
    });
    const plusMinus = Array.from({ length: level === 1 ? 5 : 12 }, (_, i) => {
      const minus = i % 2 === 1;
      const a = R(1, level === 1 ? 6 : max - 1);
      const b = minus ? R(1, a) : R(1, Math.min(level === 1 ? 4 : max - a, max - a));
      return { a, b, operator: minus ? '-' : '+', answer: minus ? a - b : a + b };
    });
    const multiplication = Array.from({ length: level === 1 ? 5 : 12 }, () => {
      const b = pick(level === 3 ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : [2, 5, 10]);
      const a = R(1, Math.min(level === 1 ? 4 : 10, Math.floor(max / b)));
      return { a, b, operator: '×', answer: a * b };
    });
    const division = Array.from({ length: 12 }, () => {
      const b = pick(level === 2 ? [2, 5, 10] : [2, 3, 4, 5, 6, 7, 8, 9, 10]);
      const answer = R(1, Math.min(10, Math.floor(max / b)));
      return { a: b * answer, b, operator: '÷', answer };
    });
    const builders = Array.from({ length: 4 }, (_, i) => {
      const choices = level === 1 ? [[10, 1]] : level === 2 ? [[10, 1], [10, 2]] :
        [[10, 1], [10, 2], [10, 5], [5, 2]];
      const [a, b] = choices[i % choices.length];
      const possible = [];
      for (let target = level === 1 ? 10 : level === 2 ? 20 : 40; target <= max; target++) {
        let count = 0;
        for (let x = 0; x * a <= target; x++) if ((target - x * a) % b === 0) count++;
        if (count >= 2) possible.push(target);
      }
      return { target: pick(possible), a, b };
    });
    return { level, firstTotal, splits, dice, patterns, routes, wallet, prices, shopPrices,
      fill, plusMinus, multiplication, division, builders, blocks: [R(5, 8), R(9, 13), R(14, 20)] };
  }

  function renderWorkbook(model) {
    if (!window.jspdf || !window.jspdf.jsPDF) throw new Error('De PDF-bibliotheek is niet geladen.');
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
    const level = model.level;
    let pageCount = 0;
    const text = (value, x, y, size = 11, bold = false, options = {}) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(size);
      doc.text(String(value), x, y, options);
    };
    const line = (x1, y1, x2, y2) => doc.line(x1, y1, x2, y2);
    const rect = (x, y, w, h, radius = 0) => radius ?
      doc.roundedRect(x, y, w, h, radius, radius) : doc.rect(x, y, w, h);
    const dot = (x, y, radius = 1.8) => doc.circle(x, y, radius, 'F');
    const centered = (value, x, y, size = 12, bold = false) =>
      text(value, x, y, size, bold, { align: 'center' });
    const box = (x, y, w, h) => rect(x, y, w, h, 2);
    const answerBox = (x, y, value = '', w = 17, h = 16) => {
      rect(x, y, w, h, 1);
      if (value !== '') centered(value, x + w / 2, y + h / 2 + 2.4, 19, true);
    };
    const page = (title, lead, instructions) => {
      if (pageCount++) doc.addPage();
      doc.setDrawColor(0); doc.setTextColor(0); doc.setFillColor(0); doc.setLineWidth(0.35);
      box(12, 12, 97, 14); text('Naam:', 15, 21, 9, true); line(29, 22, 105, 22);
      text('NIVEAU ' + level, 198, 20, 9, true, { align: 'right' });
      text(title, 12, 38, 29, true); text(lead, 12, 46, 13, true);
      line(12, 51, 198, 51);
      const lines = doc.splitTextToSize(instructions, 184);
      doc.setFontSize(10); doc.setFont('helvetica', 'normal');
      doc.text(lines, 12, 57);
    };
    const label = (x, y) => text('VOORBEELD', x, y, 8, true);
    const dots = (x, y, count, cols = 5, gap = 5, radius = 1.7) => {
      for (let i = 0; i < count; i++) dot(x + (i % cols) * gap, y + Math.floor(i / cols) * gap, radius);
    };
    const die = (x, y, value, size = 17) => {
      rect(x, y, size, size, 2);
      const faces = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8],
        5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
      faces[value].forEach(i => dot(x + 4 + (i % 3) * (size - 8) / 2,
        y + 4 + Math.floor(i / 3) * (size - 8) / 2, 1.3));
    };
    const sum = (x, y, problem, example = false) => {
      centered(problem.a, x + 7, y + 11, 19, true);
      centered(problem.operator, x + 20, y + 11, 19, true);
      centered(problem.b, x + 33, y + 11, 19, true);
      centered('=', x + 45, y + 11, 19, true);
      answerBox(x + 51, y, example ? problem.answer : '', 18, 16);
    };

    page('Splitsen', 'Hoeveel stippen ontbreken er?',
      'Kijk naar het getal. Teken in het lege bakje de stippen die nog ontbreken.');
    [{ total: 3, known: 1 }, ...model.splits].forEach((item, i) => {
      const y = 66 + i * 36;
      box(12, y, 186, 33);
      text('Samen ' + item.total, 18, y + 8, 14, true);
      if (!i) label(171, y + 7);
      rect(18, y + 11, 70, 18, 2); rect(110, y + 11, 70, 18, 2);
      centered('+', 99, y + 23, 18, true);
      dots(27, y + 17, item.known, 6, 7, 2);
      if (!i) dots(120, y + 17, item.total - item.known, 6, 7, 2);
    });

    page('Cijfers schrijven', 'Hoeveel stippen zie je?',
      level === 1 ? 'Kijk naar de stippen. Schrijf het getal in het lege vak.' :
        'Tel de stippen op alle dobbelstenen samen. Schrijf het getal in het lege vak.');
    [Array(level).fill(2), ...model.dice].forEach((values, i) => {
      const y = 66 + i * 30;
      box(12, y, 186, 27);
      values.forEach((value, j) => die(18 + j * 20, y + 5, value));
      if (!i) label(105, y + 6);
      answerBox(140, y + 4, i ? '' : values.reduce((a, b) => a + b, 0), 50, 19);
    });

    page('Patronen', 'Welke vormen komen hierna?',
      'Teken de volgende drie vormen op de plekken na de stippellijnen.');
    const shape = (type, x, y, size) => {
      const cx = x + size / 2, cy = y + size / 2, r = size * 0.35;
      if (type === 0) doc.circle(cx, cy, r);
      else if (type === 1) rect(cx - r, cy - r, 2 * r, 2 * r);
      else {
        const n = type === 2 ? 3 : type === 3 ? 4 : 5;
        const points = Array.from({ length: n }, (_, j) => {
          const angle = -Math.PI / 2 + j * Math.PI * 2 / n;
          return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
        });
        points.forEach((point, j) => line(point[0], point[1],
          points[(j + 1) % n][0], points[(j + 1) % n][1]));
      }
    };
    const examplePattern = level === 1 ? [0, 1] : level === 2 ? [0, 1, 2] : [0, 1, 2, 3];
    [examplePattern, ...model.patterns].forEach((pattern, i) => {
      const y = 66 + i * 36;
      box(12, y, 186, 33);
      if (!i) label(171, y + 6);
      const shown = pattern.length * 2;
      const givenSpacing = 10.5;
      const answerSpacing = 21;
      const answerStart = 127;
      const size = 13;
      const start = answerStart - shown * givenSpacing;
      for (let j = 0; j < shown; j++) {
        shape(pattern[j % pattern.length], start + (j + 0.5) * givenSpacing - size / 2, y + 12, size);
      }
      for (let j = 0; j < 3; j++) {
        const x = answerStart + j * answerSpacing;
        doc.setLineDashPattern([0.6, 1.2], 0);
        line(x, y + 8, x, y + 29);
        doc.setLineDashPattern([], 0);
        if (!i) shape(pattern[(shown + j) % pattern.length], x + (answerSpacing - size) / 2, y + 12, size);
      }
    });

    page('Zoek de schat', 'Vind de weg naar de ster.',
      'Teken eerst de pijlen. Volg ze daarna en teken de route. Ga niet door een kruis.');
    const arrow = (direction, x, y, size) => {
      const cx = x + size / 2, cy = y + size / 2, a = size * 0.26;
      const dx = direction === 'R' ? 1 : direction === 'L' ? -1 : 0;
      const dy = direction === 'D' ? 1 : direction === 'U' ? -1 : 0;
      line(cx - dx * a, cy - dy * a, cx + dx * a, cy + dy * a);
      line(cx + dx * a, cy + dy * a, cx + dx * a * 0.2 - dy * a * 0.6,
        cy + dy * a * 0.2 + dx * a * 0.6);
      line(cx + dx * a, cy + dy * a, cx + dx * a * 0.2 + dy * a * 0.6,
        cy + dy * a * 0.2 - dx * a * 0.6);
    };
    model.routes.forEach((route, i) => {
      const x = 12 + (i % 2) * 95, y = 65 + Math.floor(i / 2) * 108;
      box(x, y, 91, 104);
      if (!i) label(x + 64, y + 6);
      text('1. Teken de pijlen.', x + 11, y + 10, 9, true);
      const stepSize = Math.min(11, 66 / route.steps.length);
      route.steps.forEach((direction, j) => {
        const sx = x + 11 + j * stepSize;
        rect(sx, y + 13, stepSize - 1, 10, 1);
        if (!i) arrow(direction, sx, y + 13, stepSize - 1);
      });
      text('2. Teken de route.', x + 11, y + 29, 9, true);
      const gx = x + 15, gy = y + 34, width = 60, cell = width / route.size;
      rect(gx, gy, width, width);
      for (let j = 1; j < route.size; j++) {
        line(gx + j * cell, gy, gx + j * cell, gy + width);
        line(gx, gy + j * cell, gx + width, gy + j * cell);
      }
      const center = index => [gx + (index % route.size + 0.5) * cell,
        gy + (Math.floor(index / route.size) + 0.5) * cell];
      if (!i) {
        doc.setLineWidth(0.8);
        route.path.slice(1).forEach((position, j) => {
          const a = center(route.path[j]), b = center(position);
          line(a[0], a[1], b[0], b[1]);
        });
        doc.setLineWidth(0.35);
      }
      route.obstacles.forEach(index => {
        const [cx, cy] = center(index);
        centered('×', cx, cy + 2, 17, true);
      });
      const start = center(route.start), finish = center(route.finish);
      doc.setFillColor(255);
      doc.rect(start[0] - 5, start[1] - 1.7, 10, 3.4, 'F');
      doc.setFillColor(0);
      centered('START', start[0], start[1] + 0.8, 6, true);
      doc.setFillColor(255);
      doc.circle(finish[0], finish[1], cell * 0.37, 'F');
      doc.setFillColor(0);
      const star = Array.from({ length: 10 }, (_, j) => {
        const angle = -Math.PI / 2 + j * Math.PI / 5;
        const radius = cell * (j % 2 ? 0.16 : 0.34);
        return [finish[0] + Math.cos(angle) * radius, finish[1] + Math.sin(angle) * radius];
      });
      star.forEach((point, j) => line(point[0], point[1],
        star[(j + 1) % star.length][0], star[(j + 1) % star.length][1]));
    });

    const money = (x, y, value, crossed = false) => {
      const w = value >= 5 ? 12 : 9;
      if (value >= 5) rect(x, y, w, 9); else doc.circle(x + 4.5, y + 4.5, 4.5);
      centered('€' + value, x + w / 2, y + 5.8, value >= 10 ? 6 : 7, true);
      if (crossed) line(x, y + 9, x + w, y);
      return w;
    };
    const products = ['appel', 'brood', 'peer', 'wortel', 'melk', 'sinaasappel'];
    const productPicture = (index, x, y) => {
      if (index === 0 || index === 5) {
        doc.circle(x + 6, y + 7, 5);
        line(x + 6, y + 2, x + 7.5, y);
        line(x + 7.5, y, x + 9.5, y + 0.5);
      } else if (index === 1) {
        rect(x + 1, y + 3, 10, 8, 2);
        line(x + 4, y + 4, x + 4, y + 7);
        line(x + 7, y + 4, x + 7, y + 7);
      } else if (index === 2) {
        doc.circle(x + 6, y + 8, 4);
        doc.circle(x + 6, y + 4, 2.5);
        line(x + 6, y + 1.5, x + 7.5, y);
      } else if (index === 3) {
        line(x + 2, y + 3, x + 10, y + 3);
        line(x + 2, y + 3, x + 6, y + 12);
        line(x + 10, y + 3, x + 6, y + 12);
        line(x + 6, y + 3, x + 4, y);
        line(x + 6, y + 3, x + 8, y);
      } else {
        rect(x + 2, y + 3, 8, 9);
        line(x + 2, y + 3, x + 4, y);
        line(x + 4, y, x + 8, y);
        line(x + 8, y, x + 10, y + 3);
      }
    };
    const shopPage = (crossing) => {
      page('Winkeltje', crossing ? 'Welk geld gebruik je?' : 'Betaal precies genoeg.',
        crossing ? 'Kijk naar de prijs. Streep het geld door waarmee je precies betaalt.' :
          'Kijk naar de prijs. Teken in het vak het geld dat je nodig hebt.');
      if (!crossing) {
        text('Kies uit:', 17, 66, 9, true);
        let x = 39;
        [1, 2, 5, ...(level >= 2 ? [10, 20] : []), ...(level === 3 ? [50] : [])]
          .forEach(value => { x += money(x, 60, value) + 3; });
      }
      const values = crossing ? model.prices : model.shopPrices;
      [3, ...values].forEach((price, i) => {
        const y = 73 + i * 34;
        box(12, y, 186, 31);
        if (!i) label(171, y + 5);
        productPicture(i, 17, y + 9);
        text(products[i], 32, y + 11, 9);
        text('€ ' + price, 32, y + 21, 16, true);
        box(65, y + 6, 126, 19);
        if (crossing) {
          let x = 69;
          model.wallet.forEach((value, j) => {
            x += money(x, y + 11, value, !i && (j === 0 || j === 3)) + 2;
          });
        } else if (!i) {
          money(105, y + 11, 2); money(118, y + 11, 1);
        }
      });
    };
    shopPage(false);
    shopPage(true);

    page('Vul aan', 'Vul aan tot een tiental.',
      level === 3 ? 'Schrijf het ontbrekende getal in het vakje.' :
        'Teken stippen in de lege vakjes tot het laatste tiental vol is. Schrijf op hoeveel erbij komen.');
    [{ known: 7, target: 10 }, ...model.fill].forEach((item, i) => {
      const y = 66 + i * 36;
      box(12, y, 186, 33);
      if (!i) label(171, y + 6);
      centered(item.known, 35, y + 20, 19, true); centered('+', 51, y + 20, 19, true);
      answerBox(58, y + 8, i ? '' : item.target - item.known);
      centered('=', 84, y + 20, 19, true); centered(item.target, 98, y + 20, 19, true);
      if (level !== 3) {
        const known = item.known % 10, x = 119, top = y + 7, side = 9;
        for (let j = 0; j < 10; j++) {
          const cx = x + (j % 5) * side, cy = top + Math.floor(j / 5) * side;
          rect(cx, cy, side, side);
          if (j < known) dot(cx + side / 2, cy + side / 2, 1.8);
          else if (!i) doc.circle(cx + side / 2, cy + side / 2, 1.8);
        }
      }
    });

    const sumsPage = (title, problems, example) => {
      page(title, 'Reken de sommen uit.', 'Schrijf het antwoord in het lege vakje.');
      box(12, 65, 186, 24); label(20, 78); sum(78, 69, example, true);
      problems.forEach((problem, i) => {
        const x = 18 + Math.floor(i / 6) * 93, y = 97 + (i % 6) * 29;
        sum(x, y, problem);
      });
    };
    if (level === 1) {
      page('Plus & Min', 'Hoeveel zijn het er?',
        'Tel de rondjes. Bij min: streep rondjes weg. Schrijf het antwoord in het vakje.');
      [{ a: 2, b: 1, operator: '+', answer: 3 }, ...model.plusMinus].forEach((problem, i) => {
        const y = 66 + i * 36;
        box(12, y, 186, 33);
        if (!i) label(171, y + 6);
        sum(18, y + 8, problem, !i);
        const count = problem.operator === '+' ? problem.a + problem.b : problem.a;
        for (let j = 0; j < count; j++) {
          const offset = problem.operator === '+' && j >= problem.a ? 7 : 0;
          const cx = 111 + j * 6 + offset;
          doc.circle(cx, y + 17, 2.5);
        }
        if (problem.operator === '+') centered('+', 111 + problem.a * 6, y + 19, 10, true);
      });
      page('Keer', 'Hoeveel stippen zijn het samen?',
        'Kijk naar de gelijke groepjes. Tel alle stippen en schrijf het antwoord op.');
      [{ a: 2, b: 2, operator: '×', answer: 4 }, ...model.multiplication].forEach((problem, i) => {
        const y = 66 + i * 36;
        box(12, y, 186, 33);
        if (!i) label(171, y + 6);
        sum(18, y + 8, problem, !i);
        for (let j = 0; j < problem.a; j++) {
          const x = 95 + j * 23;
          box(x, y + 8, 20, 17);
          dots(x + 4, y + 13, problem.b, 5, 3, 0.8);
        }
      });
    } else {
      sumsPage('Plus & Min', model.plusMinus, { a: 15, b: 7, operator: '+', answer: 22 });
      sumsPage('Keer', model.multiplication, { a: 3, b: 5, operator: '×', answer: 15 });
      sumsPage('Delen', model.division, { a: 30, b: 5, operator: '÷', answer: 6 });
    }

    if (level === 1) {
      page('Blokken Bouwen', 'Maak je eigen blokkenfiguur.',
        'Kleur evenveel vakjes als het getal. Je mag zelf kiezen welke vakjes.');
      [4, ...model.blocks].forEach((amount, i) => {
        const x = 12 + (i % 2) * 95, y = 65 + Math.floor(i / 2) * 108;
        box(x, y, 91, 104);
        text('Kleur ' + amount + ' vakjes', x + 10, y + 13, 13, true);
        if (!i) label(x + 64, y + 6);
        const gx = x + 12, gy = y + 20, cell = 13;
        for (let j = 0; j < 25; j++) {
          const cx = gx + (j % 5) * cell, cy = gy + Math.floor(j / 5) * cell;
          if (!i && [6, 7, 11, 12].includes(j)) doc.rect(cx, cy, cell, cell, 'F');
          rect(cx, cy, cell, cell);
        }
      });
    }
    page('Getallenbouwer', 'Bouw het getal.',
      'Schrijf in de vakjes hoe je het getal maakt. Je mag ook 0 gebruiken. Er zijn soms meer goede antwoorden.');
    const example = level === 1 ? { target: 14, a: 10, b: 1, x: 1, y: 4 } :
      level === 2 ? { target: 14, a: 10, b: 2, x: 1, y: 2 } :
        { target: 35, a: 10, b: 5, x: 2, y: 3 };
    [example, ...model.builders].forEach((item, i) => {
      const y = 66 + i * 43;
      box(12, y, 186, 40);
      if (!i) label(171, y + 6);
      text('Maak ' + item.target, 18, y + 23, 16, true);
      answerBox(76, y + 12, i ? '' : item.x);
      text('× ' + item.a, 98, y + 23, 16, true);
      text('+', 124, y + 23, 16, true);
      answerBox(135, y + 12, i ? '' : item.y);
      text('× ' + item.b, 158, y + 23, 16, true);
    });
    return doc;
  }

  FORM.addEventListener('submit', event => {
    event.preventDefault();
    STATUS.textContent = '';
    try {
      const level = Number(LEVEL.value);
      const storageKey = 'werkbladen-vorige-splitsing-' + level;
      const previous = Number(localStorage.getItem(storageKey));
      const model = makeModel(level, previous);
      const pdf = renderWorkbook(model);
      localStorage.setItem(storageKey, String(model.firstTotal));
      pdf.save('werkbladen-niveau-' + level + '.pdf');
    } catch (error) {
      console.error('Werkbladen maken mislukt:', error);
      STATUS.textContent = 'De PDF kon niet worden gemaakt. Controleer of opslag is toegestaan en probeer het opnieuw.';
    }
  });
  window.werkbladen = { makeModel, renderWorkbook };
}());
